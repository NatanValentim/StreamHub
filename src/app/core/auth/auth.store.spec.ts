import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import type { Session } from '../../domain/models/session';
import { AuthClient } from '../../data/auth.client';
import { TEST_API_BASE_URL } from '../../../testing/msw-handlers';
import { API_BASE_URL } from '../config/app-config';
import type { AppError } from '../errors/app-error';
import {
  AUTH_SESSION_STORAGE_KEY,
  AuthStore,
  LOGIN_CANCELLED_MESSAGE,
  LOGIN_INVALID_MESSAGE,
} from './auth.store';
import { OAuthRedirector } from './oauth';

const validSession: Session = {
  userId: 'tw-12345',
  displayName: 'Namarava',
  avatarUrl: 'https://static-cdn.test/avatar.png',
  token: 'opaque-token',
  expiresAt: '2099-12-31T23:59:59Z',
};

/** 401 returned by `GET /auth/session` when no valid session exists (CE03/CE05). */
const unauthenticatedError: AppError = {
  code: 'UNAUTHENTICATED',
  message: 'Sua sessão expirou. Entre novamente para continuar.',
  severity: 'warning',
  retriable: false,
  httpStatus: 401,
};

/** 504 when the ProductAPI cannot reach the Twitch upstream (CE04). */
const upstreamTimeoutError: AppError = {
  code: 'UPSTREAM_TIMEOUT',
  message: 'O serviço demorou para responder. Tente novamente.',
  severity: 'warning',
  retriable: true,
  httpStatus: 504,
};

describe('AuthStore', () => {
  const authClient = {
    getSession: jest.fn(),
  };
  const router = {
    navigate: jest.fn(),
  };
  const redirector = {
    redirect: jest.fn(),
  };

  function injectStore(): AuthStore {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthClient, useValue: authClient },
        { provide: Router, useValue: router },
        { provide: API_BASE_URL, useValue: TEST_API_BASE_URL },
        { provide: OAuthRedirector, useValue: redirector },
      ],
    });

    return TestBed.inject(AuthStore);
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
    authClient.getSession.mockReset();
    router.navigate.mockReset();
    redirector.redirect.mockReset();
    router.navigate.mockResolvedValue(true);
  });

  afterEach(() => sessionStorage.clear());

  it('starts unauthenticated when storage is empty', () => {
    const store = injectStore();

    expect(store.session()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(store.token()).toBeNull();
    expect(store.loginError()).toBeNull();
    expect(store.isLoggingIn()).toBe(false);
    expect(store.status()).toBe('unauthenticated');
  });

  it('stores the session on setSession and persists it to sessionStorage', () => {
    const store = injectStore();

    store.setSession(validSession);

    expect(store.session()).toEqual(validSession);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.token()).toBe('opaque-token');
    expect(store.status()).toBe('authenticated');
    expect(JSON.parse(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY) ?? 'null')).toEqual(
      validSession,
    );
  });

  it('restores a persisted, unexpired session on construction', () => {
    sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(validSession));

    const store = injectStore();

    expect(store.isAuthenticated()).toBe(true);
    expect(store.session()).toEqual(validSession);
  });

  it('logs out and clears the persisted token', () => {
    const store = injectStore();
    store.setSession(validSession);

    store.logout();

    expect(store.session()).toBeNull();
    expect(store.token()).toBeNull();
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('discards an expired session', () => {
    const expired: Session = { ...validSession, expiresAt: '2000-01-01T00:00:00Z' };
    sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(expired));

    const store = injectStore();

    expect(store.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('discards a malformed stored session', () => {
    sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, '{not-json');

    const store = injectStore();

    expect(store.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  describe('login()', () => {
    it('redirects the browser to the ProductAPI OAuth entry point (FR-001/FR-003)', () => {
      const store = injectStore();

      store.login();

      expect(redirector.redirect).toHaveBeenCalledTimes(1);

      const url = redirector.redirect.mock.calls[0][0] as string;
      expect(url.startsWith(`${TEST_API_BASE_URL}/auth/login?`)).toBe(true);

      const redirectUri = new URL(url).searchParams.get('redirect_uri');
      expect(redirectUri).toContain('/login/callback');
    });

    it('ignores concurrent clicks while the redirect is in flight', () => {
      const store = injectStore();

      store.login();
      store.login();

      expect(redirector.redirect).toHaveBeenCalledTimes(1);
    });
  });

  describe('completeLogin()', () => {
    it('exchanges the callback for the session and enters the hub (FR-004)', async () => {
      authClient.getSession.mockReturnValue(of(validSession));
      const store = injectStore();

      await store.completeLogin({ error: null, code: 'auth-code', state: 'xyz' });

      expect(authClient.getSession).toHaveBeenCalledTimes(1);
      expect(store.session()).toEqual(validSession);
      expect(store.token()).toBe('opaque-token');
      expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toContain('opaque-token');
      expect(router.navigate).toHaveBeenCalledWith(['/']);
      expect(store.loginError()).toBeNull();
    });

    it('maps access_denied to AUTH_CANCELLED with the pt-BR guidance (US2/CE01)', async () => {
      const store = injectStore();

      await store.completeLogin({ error: 'access_denied', code: null, state: 'xyz' });

      expect(store.isAuthenticated()).toBe(false);
      expect(authClient.getSession).not.toHaveBeenCalled();
      expect(store.loginError()).toEqual({
        code: 'AUTH_CANCELLED',
        message: LOGIN_CANCELLED_MESSAGE,
        severity: 'warning',
        retriable: true,
        httpStatus: 401,
      });
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('maps cancelled to AUTH_CANCELLED (US2/CE02)', async () => {
      const store = injectStore();

      await store.completeLogin({ error: 'cancelled', code: null, state: null });

      expect(store.loginError()?.code).toBe('AUTH_CANCELLED');
      expect(store.loginError()?.message).toBe(LOGIN_CANCELLED_MESSAGE);
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('maps an invalid callback to AUTH_INVALID (CE05)', async () => {
      const store = injectStore();

      await store.completeLogin({ error: 'invalid', code: null, state: null });

      expect(store.loginError()?.code).toBe('AUTH_INVALID');
      expect(store.loginError()?.message).toBe(LOGIN_INVALID_MESSAGE);
      expect(authClient.getSession).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('maps a 401 from the session exchange to AUTH_INVALID (CE05)', async () => {
      authClient.getSession.mockReturnValue(throwError(() => unauthenticatedError));
      const store = injectStore();

      await store.completeLogin({ error: null, code: 'auth-code', state: 'xyz' });

      expect(store.loginError()?.code).toBe('AUTH_INVALID');
      expect(store.isAuthenticated()).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('surfaces a Twitch upstream timeout for retry (CE04)', async () => {
      authClient.getSession.mockReturnValue(throwError(() => upstreamTimeoutError));
      const store = injectStore();

      await store.completeLogin({ error: null, code: 'auth-code', state: 'xyz' });

      expect(store.loginError()?.code).toBe('UPSTREAM_TIMEOUT');
      expect(store.loginError()?.retriable).toBe(true);
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('clears the previous error when the spectator retries', async () => {
      const store = injectStore();
      await store.completeLogin({ error: 'cancelled', code: null, state: null });
      expect(store.loginError()).not.toBeNull();

      authClient.getSession.mockReturnValue(of(validSession));
      await store.completeLogin({ error: null, code: 'auth-code', state: 'xyz' });

      expect(store.loginError()).toBeNull();
      expect(store.isAuthenticated()).toBe(true);
    });
  });

  describe('bootstrapSession()', () => {
    it('rehydrates the stored session from GET /auth/session (FR-003)', async () => {
      sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(validSession));
      const refreshed: Session = { ...validSession, displayName: 'Namarava Atualizada' };
      authClient.getSession.mockReturnValue(of(refreshed));
      const store = injectStore();

      await store.bootstrapSession();

      expect(authClient.getSession).toHaveBeenCalledTimes(1);
      expect(store.session()).toEqual(refreshed);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('hydrates a valid session silently without re-authenticating (V9/CE06)', async () => {
      sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(validSession));
      authClient.getSession.mockReturnValue(of(validSession));
      const store = injectStore();

      await store.bootstrapSession();

      expect(authClient.getSession).toHaveBeenCalledTimes(1);
      expect(store.isAuthenticated()).toBe(true);
      expect(store.session()).toEqual(validSession);
      // Silent SSO: a spectator with a valid hub session must not be forced
      // through a new OAuth flow nor bounced back to /login.
      expect(redirector.redirect).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('logs out and redirects to /login when the token is rejected (CE03)', async () => {
      sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(validSession));
      authClient.getSession.mockReturnValue(throwError(() => unauthenticatedError));
      const store = injectStore();

      await store.bootstrapSession();

      expect(store.isAuthenticated()).toBe(false);
      expect(store.token()).toBeNull();
      expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
      expect(router.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('does not call the ProductAPI when there is no stored session', async () => {
      const store = injectStore();

      await store.bootstrapSession();

      expect(authClient.getSession).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });
});
