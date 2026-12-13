import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthStore } from './auth.store';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpTestingController;
  let logout: jest.Mock;
  let navigate: jest.Mock;
  let token: string | null;

  function setup(): void {
    logout = jest.fn();
    navigate = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthStore,
          useValue: { token: () => token, logout },
        },
        {
          provide: Router,
          useValue: { navigate },
        },
      ],
    });

    http = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  it('attaches the Bearer token from AuthStore', () => {
    token = 'token-123';
    setup();

    TestBed.inject(HttpClient)
      .get('/me/following')
      .subscribe({ error: () => undefined });

    const request = http.expectOne('/me/following');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-123');
    request.flush({ channels: [] });
  });

  it('does not attach Authorization when there is no token', () => {
    token = null;
    setup();

    TestBed.inject(HttpClient)
      .get('/login')
      .subscribe({ error: () => undefined });

    const request = http.expectOne('/login');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('on 401 logs out and redirects to /login (FR-006/CE03)', () => {
    token = 'expired-token';
    setup();

    TestBed.inject(HttpClient)
      .get('/me/following')
      .subscribe({ error: () => undefined });

    http.expectOne('/me/following').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('on 401 from the session exchange also logs out and redirects', () => {
    token = null;
    setup();

    TestBed.inject(HttpClient)
      .get('/auth/session')
      .subscribe({ error: () => undefined });

    http.expectOne('/auth/session').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('does not log out on non-401 failures', () => {
    token = 'token-123';
    setup();

    TestBed.inject(HttpClient)
      .get('/me/following')
      .subscribe({ error: () => undefined });

    http.expectOne('/me/following').flush(null, { status: 500, statusText: 'Server Error' });

    expect(logout).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
