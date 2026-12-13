import { TestBed } from '@angular/core/testing';
import { type ActivatedRouteSnapshot, type RouterStateSnapshot, Router } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthStore } from './auth.store';

describe('authGuard', () => {
  const state = {} as RouterStateSnapshot;

  function runGuard(authenticated: boolean, data: Record<string, unknown> = {}) {
    const route = { data } as unknown as ActivatedRouteSnapshot;
    const tree = { redirect: '/login' };
    const createUrlTree = jest.fn(() => tree);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { isAuthenticated: () => authenticated } },
        { provide: Router, useValue: { createUrlTree } },
      ],
    });

    const result = TestBed.runInInjectionContext(() => authGuard(route, state));

    return { result, createUrlTree, tree };
  }

  it('allows authenticated spectators into the protected hub', () => {
    const { result, createUrlTree } = runGuard(true);

    expect(result).toBe(true);
    expect(createUrlTree).not.toHaveBeenCalled();
  });

  it('blocks unauthenticated spectators and redirects to /login (FR-008)', () => {
    const { result, createUrlTree, tree } = runGuard(false);

    expect(createUrlTree).toHaveBeenCalledWith(['/login']);
    expect(result).toBe(tree);
  });

  it('redirects authenticated spectators away from the public /login route (CE06)', () => {
    const { result, createUrlTree } = runGuard(true, { public: true });

    expect(createUrlTree).toHaveBeenCalledWith(['/']);
    expect(result).toEqual({ redirect: '/login' });
  });

  it('allows unauthenticated spectators to reach the public /login route', () => {
    const { result, createUrlTree } = runGuard(false, { public: true });

    expect(result).toBe(true);
    expect(createUrlTree).not.toHaveBeenCalled();
  });
});
