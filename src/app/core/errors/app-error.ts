import type { ErrorSeverity } from '../../domain/models/error-severity';

/**
 * Normalized application error produced by `errorInterceptor` (data-model.md →
 * AppError). Messages are always user-facing and written in pt-BR
 * (Constituição VII).
 */
export interface AppError {
  /** Stable machine-readable code, e.g. `RATE_LIMITED` or `VALIDATION`. */
  code: string;
  /** pt-BR message safe to display to the user. */
  message: string;
  severity: ErrorSeverity;
  /** Whether the UI may offer a "tentar novamente" action (FR-025/FR-010). */
  retriable: boolean;
  httpStatus: number | null;
}

/**
 * Error codes shared by the ProductAPI contract (contracts/product-api.md) and
 * the client-side normalization layer.
 */
export const APP_ERROR_CODES = {
  validation: 'VALIDATION',
  unauthenticated: 'UNAUTHENTICATED',
  authCancelled: 'AUTH_CANCELLED',
  authInvalid: 'AUTH_INVALID',
  forbidden: 'FORBIDDEN',
  channelNotFound: 'CHANNEL_NOT_FOUND',
  rateLimited: 'RATE_LIMITED',
  upstreamTimeout: 'UPSTREAM_TIMEOUT',
  network: 'NETWORK_ERROR',
  server: 'SERVER_ERROR',
  unknown: 'UNKNOWN',
} as const;

/**
 * Narrows an unknown thrown value to an `AppError` so interceptors can stay
 * idempotent when the error has already been normalized.
 */
export function isAppError(value: unknown): value is AppError {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<AppError>;

  return (
    typeof candidate.code === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.severity === 'string' &&
    typeof candidate.retriable === 'boolean'
  );
}
