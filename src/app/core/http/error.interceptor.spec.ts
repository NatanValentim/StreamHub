import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { rateLimitProblemFixture, validationProblemFixture } from '../../../testing/msw-handlers';
import type { AppError } from '../errors/app-error';
import { errorInterceptor, toAppError } from './error.interceptor';
import { NotificationService } from './notification.service';

describe('toAppError', () => {
  function httpError(status: number, body: unknown = null): HttpErrorResponse {
    return new HttpErrorResponse({ status, statusText: 'Error', error: body });
  }

  it('maps 400 ProblemDetails to VALIDATION with the backend pt-BR detail', () => {
    const error = toAppError(httpError(400, validationProblemFixture));

    expect(error).toEqual({
      code: 'VALIDATION',
      message: 'O campo provider é obrigatório.',
      severity: 'warning',
      retriable: false,
      httpStatus: 400,
    });
  });

  it.each([
    { status: 401, code: 'UNAUTHENTICATED', retriable: false },
    { status: 403, code: 'FORBIDDEN', retriable: false },
    { status: 404, code: 'CHANNEL_NOT_FOUND', retriable: false },
    { status: 429, code: 'RATE_LIMITED', retriable: true },
    { status: 500, code: 'SERVER_ERROR', retriable: true },
    { status: 502, code: 'SERVER_ERROR', retriable: true },
    { status: 503, code: 'SERVER_ERROR', retriable: true },
    { status: 504, code: 'UPSTREAM_TIMEOUT', retriable: true },
  ])('maps $status to $code', ({ status, code, retriable }) => {
    const error = toAppError(httpError(status));

    expect(error.code).toBe(code);
    expect(error.httpStatus).toBe(status);
    expect(error.retriable).toBe(retriable);
    expect(error.message).toMatch(/[a-zà-ú]/i);
    expect(error.message).not.toMatch(/undefined/);
  });

  it('falls back to a pt-BR message when the body is not ProblemDetails', () => {
    const error = toAppError(httpError(401, 'not json'));

    expect(error.code).toBe('UNAUTHENTICATED');
    expect(error.message).toBe('Sua sessão expirou. Entre novamente para continuar.');
  });

  it('maps status 0 (network/timeout) to NETWORK_ERROR', () => {
    const error = toAppError(httpError(0, new ProgressEvent('error')));

    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.retriable).toBe(true);
  });

  it('prefers the ProblemDetails code over the status default', () => {
    const error = toAppError(
      httpError(401, {
        status: 401,
        code: 'AUTH_CANCELLED',
        title: 'Autorização cancelada',
        detail: 'Login cancelado. Tente novamente.',
      }),
    );

    expect(error.code).toBe('AUTH_CANCELLED');
    expect(error.message).toBe('Login cancelado. Tente novamente.');
  });

  it('is idempotent for an already normalized AppError', () => {
    const normalized: AppError = {
      code: 'RATE_LIMITED',
      message: 'Muitas solicitações.',
      severity: 'warning',
      retriable: true,
      httpStatus: 429,
    };

    expect(toAppError(normalized)).toBe(normalized);
  });

  it('normalizes unknown thrown values', () => {
    const error = toAppError(new Error('boom'));

    expect(error.code).toBe('UNKNOWN');
    expect(error.httpStatus).toBeNull();
  });
});

describe('errorInterceptor', () => {
  let http: HttpTestingController;
  let notify: jest.Mock;

  beforeEach(() => {
    notify = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: { notify } },
      ],
    });

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('rethrows a normalized AppError and notifies the user', () => {
    let received: AppError | undefined;

    TestBed.inject(HttpClient)
      .get('/me/following')
      .subscribe({ error: (error: AppError) => (received = error) });

    http
      .expectOne('/me/following')
      .flush(validationProblemFixture, { status: 400, statusText: 'Bad Request' });

    expect(received?.code).toBe('VALIDATION');
    expect(received?.message).toBe('O campo provider é obrigatório.');
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ code: 'VALIDATION' }));
  });

  it('does not notify retryable failures (the retry layer owns them)', () => {
    TestBed.inject(HttpClient)
      .get('/me/following')
      .subscribe({ error: () => undefined });

    http
      .expectOne('/me/following')
      .flush(rateLimitProblemFixture, { status: 429, statusText: 'Too Many Requests' });

    expect(notify).not.toHaveBeenCalled();
  });

  it('notifies server errors, which are not automatically retried', () => {
    TestBed.inject(HttpClient)
      .get('/me/following')
      .subscribe({ error: () => undefined });

    http.expectOne('/me/following').flush(null, { status: 500, statusText: 'Server Error' });

    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ code: 'SERVER_ERROR' }));
  });
});
