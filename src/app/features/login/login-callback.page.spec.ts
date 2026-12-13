import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import type { AppError } from '../../core/errors/app-error';
import { LoginCallbackPage } from './login-callback.page';

const cancelledError: AppError = {
  code: 'AUTH_CANCELLED',
  message: 'Login cancelado. Tente novamente.',
  severity: 'warning',
  retriable: true,
  httpStatus: 401,
};

describe('LoginCallbackPage', () => {
  const completeLogin = jest.fn();
  const loginError = signal<AppError | null>(null);
  const navigate = jest.fn();

  function create(queryParams: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      imports: [LoginCallbackPage],
      providers: [
        {
          provide: AuthStore,
          useValue: { completeLogin, loginError: loginError.asReadonly() },
        },
        { provide: Router, useValue: { navigate } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
        },
      ],
    });

    const fixture = TestBed.createComponent(LoginCallbackPage);
    fixture.detectChanges();

    return fixture;
  }

  function text(fixture: ReturnType<typeof create>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  beforeEach(() => {
    completeLogin.mockReset();
    loginError.set(null);
    navigate.mockReset();
  });

  it('completes the login with the query parameters received on the callback', () => {
    create({ code: 'auth-code', state: 'xyz' });

    expect(completeLogin).toHaveBeenCalledWith({
      error: null,
      code: 'auth-code',
      state: 'xyz',
    });
  });

  it('shows the in-progress state while the callback is being exchanged', () => {
    const fixture = create({ code: 'auth-code' });

    expect(text(fixture)).toContain('Concluindo login');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows the pt-BR warning and the retry action on failure (US2/FR-007)', () => {
    loginError.set(cancelledError);
    const fixture = create({ error: 'cancelled' });

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain('Login cancelado. Tente novamente.');

    const retry = fixture.nativeElement.querySelector('button') as HTMLButtonElement | null;
    expect(retry?.textContent).toContain('Tentar novamente');
  });

  it('restarts the flow from /login when the spectator retries', () => {
    loginError.set(cancelledError);
    const fixture = create({ error: 'cancelled' });

    const retry = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    retry.click();

    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
