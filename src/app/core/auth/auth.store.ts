import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthClient } from '../../data/auth.client';
import type { Session } from '../../domain/models/session';
import { API_BASE_URL } from '../config/app-config';
import { APP_ERROR_CODES, type AppError } from '../errors/app-error';
import { toAppError } from '../http/error.interceptor';
import {
  buildLoginRedirectUrl,
  callbackRedirectUri,
  OAuthRedirector,
  parseOAuthCallback,
  type OAuthCallback,
} from './oauth';

/** `sessionStorage` key holding the authenticated session (R10). */
export const AUTH_SESSION_STORAGE_KEY = 'streamhub.session';

/** pt-BR feedback required when the spectator denies/cancels authorization (US2). */
export const LOGIN_CANCELLED_MESSAGE = 'Login cancelado. Tente novamente.';

/** pt-BR feedback when the OAuth callback is invalid (CE05). */
export const LOGIN_INVALID_MESSAGE = 'Não foi possível concluir o login. Tente novamente.';

/** Protected hub route (ui-contracts.md). */
const HUB_PATH = '/';

/** Public login route (FR-001). */
const LOGIN_PATH = '/login';

/**
 * Authentication status (data-model.md → AuthStatus).
 * `authenticating` covers both the redirect start and the callback exchange.
 */
export type AuthStatus = 'unauthenticated' | 'authenticating' | 'authenticated' | 'failed';

/**
 * Authentication state and login flow for the SPA (R3 / R10).
 *
 * The login button starts the Twitch OAuth Authorization Code Grant Flow as a
 * browser redirect brokered by the ProductAPI (research.md R1); the SPA never
 * handles the Twitch client secret or access token. After the callback, the
 * session is rehydrated from `GET /auth/session`.
 *
 * The token lives only in memory + `sessionStorage` and is never rendered. The
 * store owns session lifecycle transitions and the pt-BR error feedback
 * consumed by the login and callback pages (US1/US2).
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly authClient = inject(AuthClient);
  private readonly router = inject(Router);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly redirector = inject(OAuthRedirector);

  private readonly sessionState = signal<Session | null>(readStoredSession());
  private readonly loginErrorState = signal<AppError | null>(null);
  private readonly loginPendingState = signal(false);

  /** Current authenticated spectator, or `null` when logged out. */
  readonly session = this.sessionState.asReadonly();

  /** True when a valid session is held (FR-002). */
  readonly isAuthenticated = computed(() => this.sessionState() !== null);

  /** Bearer token consumed by `authInterceptor`, if any. */
  readonly token = computed(() => this.sessionState()?.token ?? null);

  /** Last login failure, rendered by the login/callback pages (US2). */
  readonly loginError = this.loginErrorState.asReadonly();

  /** True while the redirect/callback round-trip is in progress. */
  readonly isLoggingIn = this.loginPendingState.asReadonly();

  /** Derived authentication status (data-model.md → AuthState.status). */
  readonly status = computed<AuthStatus>(() => {
    if (this.loginPendingState()) {
      return 'authenticating';
    }

    if (this.loginErrorState() !== null) {
      return 'failed';
    }

    return this.sessionState() !== null ? 'authenticated' : 'unauthenticated';
  });

  /** Stores an authenticated session and persists it for reloads (FR-004). */
  setSession(session: Session): void {
    this.sessionState.set(session);
    this.loginErrorState.set(null);
    persistSession(session);
  }

  /**
   * Starts the Twitch OAuth Authorization Code Grant Flow (FR-001/FR-003) by
   * navigating the browser to the ProductAPI entry point.
   */
  login(): void {
    if (this.loginPendingState()) {
      return;
    }

    this.loginErrorState.set(null);
    this.loginPendingState.set(true);

    this.redirector.redirect(
      buildLoginRedirectUrl(this.apiBaseUrl, callbackRedirectUri(resolveBaseUri())),
    );
  }

  /**
   * Completes the login after the ProductAPI redirects back (FR-004/FR-005).
   *
   * - `?error=access_denied|cancelled` → `AUTH_CANCELLED` + pt-BR message (US2).
   * - `?error=invalid` / invalid state → `AUTH_INVALID` (CE05).
   * - Otherwise exchanges the callback for the session via `GET /auth/session`.
   *
   * On any failure the spectator stays unauthenticated on `/login` with the
   * pt-BR message and may retry (FR-005/FR-007).
   */
  async completeLogin(
    callback: OAuthCallback = parseOAuthCallback(currentSearch()),
  ): Promise<void> {
    this.loginErrorState.set(null);
    this.loginPendingState.set(true);

    try {
      const callbackError = mapCallbackError(callback.error);

      if (callbackError) {
        this.loginErrorState.set(callbackError);
        await this.router.navigate([LOGIN_PATH]);
        return;
      }

      const session = await firstValueFrom(this.authClient.getSession());
      this.setSession(session);
      await this.router.navigate([HUB_PATH]);
    } catch (error) {
      this.loginErrorState.set(normalizeLoginError(error));
      await this.router.navigate([LOGIN_PATH]);
    } finally {
      this.loginPendingState.set(false);
    }
  }

  /**
   * Rehydrates a persisted session on app start (FR-003). An expired/invalid
   * token logs the spectator out and sends them to `/login` (CE03); transient
   * failures keep the stored session so the hub can retry later.
   */
  async bootstrapSession(): Promise<void> {
    const current = this.sessionState();

    if (!current) {
      return;
    }

    try {
      const session = await firstValueFrom(this.authClient.getSession());
      this.setSession(session);
    } catch (error) {
      if (!isInvalidSession(error)) {
        return;
      }

      this.logout();
      await this.router.navigate([LOGIN_PATH]);
    }
  }

  /** Clears session state and persisted token (FR-003/CE03). */
  logout(): void {
    this.sessionState.set(null);
    this.loginErrorState.set(null);
    clearStoredSession();
  }
}

function resolveBaseUri(): string {
  return typeof document === 'undefined' ? 'http://localhost/' : document.baseURI;
}

function currentSearch(): string {
  return typeof window === 'undefined' ? '' : window.location.search;
}

/**
 * Maps the OAuth callback error parameter to a pt-BR `AppError`.
 * Twitch reports both denial and cancellation as `access_denied`;
 * `cancelled`/`invalid` come from the ProductAPI redirect contract.
 */
function mapCallbackError(error: string | null): AppError | null {
  if (!error) {
    return null;
  }

  const normalized = error.toLowerCase();

  if (normalized === 'access_denied' || normalized === 'cancelled') {
    return {
      code: APP_ERROR_CODES.authCancelled,
      message: LOGIN_CANCELLED_MESSAGE,
      severity: 'warning',
      retriable: true,
      httpStatus: 401,
    };
  }

  return {
    code: APP_ERROR_CODES.authInvalid,
    message: LOGIN_INVALID_MESSAGE,
    severity: 'warning',
    retriable: true,
    httpStatus: 400,
  };
}

/** Normalizes a failure from the callback exchange into a pt-BR `AppError`. */
function normalizeLoginError(error: unknown): AppError {
  const appError = toAppError(error);

  if (appError.httpStatus === 401 || appError.code === APP_ERROR_CODES.unauthenticated) {
    return {
      code: APP_ERROR_CODES.authInvalid,
      message: LOGIN_INVALID_MESSAGE,
      severity: 'warning',
      retriable: true,
      httpStatus: 401,
    };
  }

  return appError;
}

/** CE03 — expired or invalid token (401/`UNAUTHENTICATED`). */
function isInvalidSession(error: unknown): boolean {
  const normalized = toAppError(error);

  return normalized.httpStatus === 401 || normalized.code === APP_ERROR_CODES.unauthenticated;
}

function readStoredSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);

    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!isSession(parsed) || isExpired(parsed.expiresAt)) {
      clearStoredSession();
      return null;
    }

    return parsed;
  } catch {
    clearStoredSession();
    return null;
  }
}

function persistSession(session: Session): void {
  try {
    sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode/quota); session stays in memory.
  }
}

function clearStoredSession(): void {
  try {
    sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Nothing else to clear.
  }
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<Session>;

  return (
    typeof candidate.userId === 'string' &&
    typeof candidate.displayName === 'string' &&
    typeof candidate.token === 'string' &&
    typeof candidate.expiresAt === 'string'
  );
}

function isExpired(expiresAt: string): boolean {
  const expiration = Date.parse(expiresAt);

  return Number.isNaN(expiration) || expiration <= Date.now();
}
