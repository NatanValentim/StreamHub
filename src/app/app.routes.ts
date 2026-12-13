import type { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

/**
 * Application routes (R10 / ui-contracts.md):
 * - `/login` is public (FR-001) but redirects authenticated spectators to `/`;
 * - `/login/callback` receives the OAuth redirect from the ProductAPI (FR-004);
 * - `/` is the protected hub (FR-002/FR-008);
 * - anything else redirects home.
 *
 * Feature pages are lazy-loaded to keep the initial bundle small.
 */
export const routes: Routes = [
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/hub/hub.page').then((m) => m.HubPage),
    title: 'StreamHub — Hub de Streams',
  },
  {
    path: 'login/callback',
    loadComponent: () =>
      import('./features/login/login-callback.page').then((m) => m.LoginCallbackPage),
    title: 'StreamHub — Entrando',
  },
  {
    path: 'login',
    data: { public: true },
    canActivate: [authGuard],
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
    title: 'StreamHub — Entrar',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
