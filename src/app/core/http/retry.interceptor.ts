import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject, InjectionToken } from '@angular/core';
import { concatMap, retryWhen, throwError, timer } from 'rxjs';
import { APP_ERROR_CODES, isAppError } from '../errors/app-error';

/**
 * Backoff delays in milliseconds applied before retry #1, #2 and #3
 * (R4 / FR-010 / CE06). Overridable in tests to run without real waits.
 */
export const RETRY_DELAYS_MS = new InjectionToken<readonly number[]>('RETRY_DELAYS_MS', {
  providedIn: 'root',
  factory: () => [300, 600, 1200],
});

/** Maximum extra wait added to each delay to avoid synchronized retries. */
const MAX_JITTER_RATIO = 0.2;

/**
 * Retries only rate-limit and timeout failures: HTTP 429 and network/timeout
 * status 0 (CE06). 401 and every other status propagate immediately.
 */
export function isRetriableError(error: unknown): boolean {
  if (error instanceof HttpErrorResponse) {
    return error.status === 429 || error.status === 0;
  }

  if (isAppError(error)) {
    return (
      error.retriable &&
      (error.httpStatus === 429 ||
        error.httpStatus === 0 ||
        error.code === APP_ERROR_CODES.rateLimited ||
        error.code === APP_ERROR_CODES.upstreamTimeout ||
        error.code === APP_ERROR_CODES.network)
    );
  }

  return false;
}

/** Exponential backoff with light jitter for the given 1-based retry count. */
export function backoffDelayMs(
  retryCount: number,
  delays: readonly number[] = [300, 600, 1200],
): number {
  const base = delays[Math.min(Math.max(retryCount - 1, 0), delays.length - 1)] ?? 0;

  if (base <= 0) {
    return 0;
  }

  return base + Math.round(base * MAX_JITTER_RATIO * Math.random());
}

/**
 * Replays 429/timeout requests with exponential backoff (3 retries:
 * ~300 → 600 → 1200 ms + jitter). After the last retry the original error is
 * propagated to the caller (FR-010/CE06).
 */
export const retryInterceptor: HttpInterceptorFn = (request, next) => {
  const delays = inject(RETRY_DELAYS_MS);

  return next(request).pipe(
    retryWhen((errors) =>
      errors.pipe(
        concatMap((error: unknown, retryIndex: number) => {
          if (!isRetriableError(error) || retryIndex >= delays.length) {
            return throwError(() => error);
          }

          return timer(backoffDelayMs(retryIndex + 1, delays));
        }),
      ),
    ),
  );
};
