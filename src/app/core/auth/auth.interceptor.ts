import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { isAppError } from '../errors/app-error';
import { AuthStore } from './auth.store';

const LOGIN_PATH = '/login';

/**
 * Attaches the Bearer token from `AuthStore` to every request and, on 401,
 * clears the session and sends the spectator back to `/login`
 * (FR-006/CE03).
 *
 * Login itself is a browser redirect (not an HTTP call), so every 401 means the
 * session is no longer valid and must be re-established.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const token = authStore.token();

  const authorizedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorizedRequest).pipe(
    catchError((error: unknown) => {
      if (isUnauthorized(error)) {
        authStore.logout();
        void router.navigate([LOGIN_PATH]);
      }

      return throwError(() => error);
    }),
  );
};

function isUnauthorized(error: unknown): boolean {
  if (error instanceof HttpErrorResponse) {
    return error.status === 401;
  }

  return isAppError(error) && (error.httpStatus === 401 || error.code === 'UNAUTHENTICATED');
}
