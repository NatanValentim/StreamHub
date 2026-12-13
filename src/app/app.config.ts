import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthStore } from './core/auth/auth.store';
import { errorInterceptor } from './core/http/error.interceptor';
import { retryInterceptor } from './core/http/retry.interceptor';
import { routes } from './app.routes';

/**
 * Application providers (R2/R4).
 *
 * - Zoneless change detection: the project runs without zone.js (the Jest setup
 *   already uses the zoneless environment).
 * - Interceptor order is significant: auth (outer) → retry → error (inner).
 *   The error interceptor normalizes failures to `AppError`; the retry
 *   interceptor understands both `HttpErrorResponse` and `AppError`.
 * - Angular Material 22 no longer depends on `@angular/animations`, so no
 *   animations provider is required.
 * - On start, a persisted session is revalidated with `GET /auth/session`
 *   (FR-003/CE07) without blocking the first paint.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor, retryInterceptor, errorInterceptor]),
    ),
    provideAppInitializer(() => {
      void inject(AuthStore).bootstrapSession();
    }),
  ],
};
