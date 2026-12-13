import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import type { ProblemDetails } from '../../domain/mappers/product-api.dto';
import type { ErrorSeverity } from '../../domain/models/error-severity';
import { APP_ERROR_CODES, type AppError, isAppError } from '../errors/app-error';
import { NotificationService } from './notification.service';

interface ErrorDescriptor {
  code: string;
  message: string;
  severity: ErrorSeverity;
  retriable: boolean;
}

const NETWORK_ERROR: ErrorDescriptor = {
  code: APP_ERROR_CODES.network,
  message: 'Falha de conexão. Verifique sua internet e tente novamente.',
  severity: 'error',
  retriable: true,
};

const SERVER_ERROR: ErrorDescriptor = {
  code: APP_ERROR_CODES.server,
  message: 'Não foi possível concluir a solicitação. Tente novamente em instantes.',
  severity: 'error',
  retriable: true,
};

const UNKNOWN_ERROR: ErrorDescriptor = {
  code: APP_ERROR_CODES.unknown,
  message: 'Ocorreu um erro inesperado. Tente novamente.',
  severity: 'error',
  retriable: false,
};

/**
 * pt-BR fallbacks per ProductAPI status (contracts/product-api.md). The values
 * are used when the ProblemDetails body does not carry a `detail`/`title`.
 */
const STATUS_DESCRIPTORS: Readonly<Record<number, ErrorDescriptor>> = {
  0: NETWORK_ERROR,
  400: {
    code: APP_ERROR_CODES.validation,
    message: 'Dados inválidos. Revise as informações e tente novamente.',
    severity: 'warning',
    retriable: false,
  },
  401: {
    code: APP_ERROR_CODES.unauthenticated,
    message: 'Sua sessão expirou. Entre novamente para continuar.',
    severity: 'warning',
    retriable: false,
  },
  403: {
    code: APP_ERROR_CODES.forbidden,
    message: 'Você não tem permissão para acessar este recurso.',
    severity: 'error',
    retriable: false,
  },
  404: {
    code: APP_ERROR_CODES.channelNotFound,
    message: 'O canal solicitado não foi encontrado.',
    severity: 'warning',
    retriable: false,
  },
  408: {
    code: APP_ERROR_CODES.upstreamTimeout,
    message: 'O serviço demorou para responder. Tente novamente.',
    severity: 'warning',
    retriable: true,
  },
  429: {
    code: APP_ERROR_CODES.rateLimited,
    message: 'Muitas solicitações em pouco tempo. Aguarde um instante e tente novamente.',
    severity: 'warning',
    retriable: true,
  },
  500: SERVER_ERROR,
  502: SERVER_ERROR,
  503: SERVER_ERROR,
  504: {
    code: APP_ERROR_CODES.upstreamTimeout,
    message: 'O serviço demorou para responder. Tente novamente.',
    severity: 'warning',
    retriable: true,
  },
};

/** Status the retry interceptor may replay; do not notify until it gives up. */
const AUTO_RETRIED_STATUSES: ReadonlySet<number> = new Set([0, 408, 429, 504]);

/**
 * Normalizes any thrown value into an `AppError` with a pt-BR message.
 * Exported so it can be unit-tested without an HTTP round-trip.
 */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (!(error instanceof HttpErrorResponse)) {
    return {
      code: APP_ERROR_CODES.unknown,
      message: UNKNOWN_ERROR.message,
      severity: UNKNOWN_ERROR.severity,
      retriable: UNKNOWN_ERROR.retriable,
      httpStatus: null,
    };
  }

  const status = typeof error.status === 'number' ? error.status : null;
  const descriptor = status === null ? UNKNOWN_ERROR : descriptorForStatus(status);
  const problem = extractProblemDetails(error.error);
  const problemCode = problem?.code?.trim();
  const problemMessage = problem?.detail?.trim() || problem?.title?.trim();

  return {
    code: problemCode ? problemCode : descriptor.code,
    message: problemMessage ? problemMessage : descriptor.message,
    severity: descriptor.severity,
    retriable: descriptor.retriable,
    httpStatus: status,
  };
}

/**
 * Normalizes every HTTP failure into an `AppError` and surfaces non-retriable
 * errors through the `NotificationService` (R4). Retryable failures stay silent
 * here; the retry interceptor replays them and the store reports the final
 * failure once backoff is exhausted (FR-010/CE06).
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const notifications = inject(NotificationService);

  return next(request).pipe(
    catchError((error: unknown) => {
      const appError = toAppError(error);

      if (!isAutoRetried(appError)) {
        notifications.notify(appError);
      }

      return throwError(() => appError);
    }),
  );
};

function descriptorForStatus(status: number): ErrorDescriptor {
  const exact = STATUS_DESCRIPTORS[status];

  if (exact) {
    return exact;
  }

  return status >= 500 ? SERVER_ERROR : UNKNOWN_ERROR;
}

function isAutoRetried(error: AppError): boolean {
  return error.httpStatus !== null && AUTO_RETRIED_STATUSES.has(error.httpStatus);
}

function extractProblemDetails(body: unknown): ProblemDetails | null {
  if (typeof body === 'string') {
    try {
      const parsed: unknown = JSON.parse(body);
      return isProblemDetails(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  return isProblemDetails(body) ? body : null;
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  return 'detail' in value || 'title' in value || 'code' in value || 'status' in value;
}
