import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/**
 * Guards routing on authentication state (FR-008/CE06).
 *
 * - Protected routes: an unauthenticated spectator is sent to `/login`.
 * - Public routes (`data.public === true`, e.g. `/login`): an authenticated
 *   spectator is sent back to the hub instead of authenticating twice.
 */
export const authGuard: CanActivateFn = (route) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const isPublic = route.data?.['public'] === true;

  if (isPublic) {
    return authStore.isAuthenticated() ? router.createUrlTree(['/']) : true;
  }

  return authStore.isAuthenticated() ? true : router.createUrlTree(['/login']);
};
