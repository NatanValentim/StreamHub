import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from '../../app.routes';
import { AUTH_SESSION_STORAGE_KEY } from '../../core/auth/auth.store';
import { AuthClient } from '../../data/auth.client';
import type { Session } from '../../domain/models/session';

const session: Session = {
  userId: 'tw-12345',
  displayName: 'Namarava',
  avatarUrl: 'https://static-cdn.test/avatar.png',
  token: 'opaque-test-token',
  expiresAt: '2099-12-31T23:59:59Z',
};

/** Lets the async callback exchange + navigation settle. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * US1/US2 end-to-end wiring: real routes + guard + AuthStore, with only the
 * ProductAPI transport stubbed (FR-004/FR-005, quickstart V1/V2).
 */
describe('Login flow (route integration)', () => {
  const authClient = {
    getSession: jest.fn(),
  };
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    authClient.getSession.mockReset();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), { provide: AuthClient, useValue: authClient }],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  it('redirects an unauthenticated spectator from / to /login (FR-008)', async () => {
    const harness = await RouterTestingHarness.create('/');

    expect(router.url).toBe('/login');
    expect(harness.routeNativeElement?.textContent).toContain('Entrar com Twitch');
    expect(authClient.getSession).not.toHaveBeenCalled();
  });

  it('enters the hub after a successful OAuth callback (FR-004)', async () => {
    authClient.getSession.mockReturnValue(of(session));

    const harness = await RouterTestingHarness.create('/login/callback?code=abc');
    await settle();
    harness.detectChanges();

    expect(router.url).toBe('/');
    expect(harness.routeNativeElement?.querySelector('app-main-stream')).not.toBeNull();
    expect(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toContain('opaque-test-token');
  });

  it('stays on /login with a pt-BR warning when authorization is cancelled (US2)', async () => {
    const harness = await RouterTestingHarness.create('/login/callback?error=cancelled');
    await settle();
    harness.detectChanges();

    expect(router.url).toBe('/login');
    expect(harness.routeNativeElement?.textContent).toContain('Login cancelado. Tente novamente.');
    expect(authClient.getSession).not.toHaveBeenCalled();
  });
});
