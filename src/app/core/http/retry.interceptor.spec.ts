import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  rateLimitProblemFixture,
  upstreamTimeoutProblemFixture,
} from '../../../testing/msw-handlers';
import {
  backoffDelayMs,
  isRetriableError,
  RETRY_DELAYS_MS,
  retryInterceptor,
} from './retry.interceptor';

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 10));

describe('backoffDelayMs', () => {
  it('applies exponential delays with light jitter', () => {
    expect(backoffDelayMs(1, [300, 600, 1200])).toBeGreaterThanOrEqual(300);
    expect(backoffDelayMs(1, [300, 600, 1200])).toBeLessThanOrEqual(360);
    expect(backoffDelayMs(2, [300, 600, 1200])).toBeGreaterThanOrEqual(600);
    expect(backoffDelayMs(2, [300, 600, 1200])).toBeLessThanOrEqual(720);
    expect(backoffDelayMs(3, [300, 600, 1200])).toBeGreaterThanOrEqual(1200);
    expect(backoffDelayMs(3, [300, 600, 1200])).toBeLessThanOrEqual(1440);
  });
});

describe('isRetriableError', () => {
  const appError = (code: string, httpStatus: number | null, retriable = true) => ({
    code,
    message: 'erro',
    severity: 'warning' as const,
    retriable,
    httpStatus,
  });

  it('retries 429 and status 0 HttpErrorResponses', () => {
    expect(isRetriableError(new HttpErrorResponse({ status: 429 }))).toBe(true);
    expect(isRetriableError(new HttpErrorResponse({ status: 0 }))).toBe(true);
  });

  it('does not retry 401 or other statuses', () => {
    expect(isRetriableError(new HttpErrorResponse({ status: 401 }))).toBe(false);
    expect(isRetriableError(new HttpErrorResponse({ status: 500 }))).toBe(false);
  });

  it('understands errors already normalized by the error interceptor', () => {
    expect(isRetriableError(appError('RATE_LIMITED', 429))).toBe(true);
    expect(isRetriableError(appError('UPSTREAM_TIMEOUT', 504))).toBe(true);
    expect(isRetriableError(appError('UNAUTHENTICATED', 401, false))).toBe(false);
  });
});

describe('retryInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([retryInterceptor])),
        provideHttpClientTesting(),
        { provide: RETRY_DELAYS_MS, useValue: [0, 0, 0] },
      ],
    });

    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('retries a 429 and succeeds on the next attempt', async () => {
    const values: unknown[] = [];
    const errors: unknown[] = [];

    client.get('/me/following').subscribe({
      next: (value: unknown) => values.push(value),
      error: (error: unknown) => errors.push(error),
    });

    http
      .expectOne('/me/following')
      .flush(rateLimitProblemFixture, { status: 429, statusText: 'Too Many Requests' });

    await settle();

    http.expectOne('/me/following').flush({ channels: [] });

    expect(errors).toHaveLength(0);
    expect(values).toEqual([{ channels: [] }]);
  });

  it('retries a timeout (status 0) and succeeds on the next attempt', async () => {
    const values: unknown[] = [];

    client.get('/channels/shroud/live').subscribe({
      next: (value: unknown) => values.push(value),
      error: () => undefined,
    });

    http.expectOne('/channels/shroud/live').error(new ProgressEvent('error'));

    await settle();

    http.expectOne('/channels/shroud/live').flush({ isLive: true });

    expect(values).toEqual([{ isLive: true }]);
  });

  it('gives up after 3 retries and propagates the last error', async () => {
    const errors: HttpErrorResponse[] = [];

    client.get('/me/following').subscribe({
      error: (error: HttpErrorResponse) => errors.push(error),
    });

    for (let attempt = 0; attempt < 4; attempt += 1) {
      http
        .expectOne('/me/following')
        .flush(
          attempt === 3 ? upstreamTimeoutProblemFixture : rateLimitProblemFixture,
          attempt === 3
            ? { status: 504, statusText: 'Gateway Timeout' }
            : { status: 429, statusText: 'Too Many Requests' },
        );

      if (attempt < 3) {
        await settle();
      }
    }

    expect(errors).toHaveLength(1);
    expect(errors[0].status).toBe(504);
  });

  it('does not retry a 401', async () => {
    const errors: HttpErrorResponse[] = [];

    client.get('/auth/session').subscribe({
      error: (error: HttpErrorResponse) => errors.push(error),
    });

    http.expectOne('/auth/session').flush(null, { status: 401, statusText: 'Unauthorized' });

    await settle();

    http.expectNone('/auth/session');
    expect(errors).toHaveLength(1);
    expect(errors[0].status).toBe(401);
  });
});
