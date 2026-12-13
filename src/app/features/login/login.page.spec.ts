import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthStore } from '../../core/auth/auth.store';
import type { AppError } from '../../core/errors/app-error';
import { LoginPage } from './login.page';

const cancelledError: AppError = {
  code: 'AUTH_CANCELLED',
  message: 'Login cancelado. Tente novamente.',
  severity: 'warning',
  retriable: true,
  httpStatus: 401,
};

describe('LoginPage', () => {
  const login = jest.fn();
  const loginError = signal<AppError | null>(null);
  const isLoggingIn = signal(false);

  function create() {
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        {
          provide: AuthStore,
          useValue: { login, loginError: loginError.asReadonly(), isLoggingIn },
        },
      ],
    });

    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();

    return fixture;
  }

  function text(fixture: ReturnType<typeof create>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  beforeEach(() => {
    login.mockReset();
    loginError.set(null);
    isLoggingIn.set(false);
  });

  it('renders the product title and the primary Twitch action (R6 / ui-contracts)', () => {
    const fixture = create();

    expect(text(fixture)).toContain('Hub de Streams');
    expect(text(fixture)).toContain('Entre com a Twitch');

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button).not.toBeNull();
    expect(button.textContent).toContain('Entrar com Twitch');
    expect(button.disabled).toBe(false);
  });

  it('starts the login flow when "Entrar com Twitch" is clicked (US1 c1)', () => {
    const fixture = create();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();

    expect(login).toHaveBeenCalledTimes(1);
  });

  it('shows the pt-BR cancellation warning and stays on /login (US1 c2)', () => {
    const fixture = create();
    loginError.set(cancelledError);
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement | null;
    expect(alert).not.toBeNull();
    expect(alert?.textContent).toContain('Login cancelado. Tente novamente.');
    expect(login).not.toHaveBeenCalled();
  });

  it('does not render an alert while there is no error', () => {
    const fixture = create();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('disables the action and announces progress while logging in', () => {
    isLoggingIn.set(true);
    const fixture = create();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(text(fixture)).toContain('Entrando');

    button.click();

    expect(login).not.toHaveBeenCalled();
  });
});
