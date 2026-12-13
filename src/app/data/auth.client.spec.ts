import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../core/config/app-config';
import type { Session } from '../domain/models/session';
import { sessionDtoFixture, TEST_API_BASE_URL } from '../../testing/msw-handlers';
import { AuthClient } from './auth.client';

describe('AuthClient', () => {
  let client: AuthClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: TEST_API_BASE_URL },
      ],
    });

    client = TestBed.inject(AuthClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('GETs /auth/session and maps the response (including the product token) to a Session', () => {
    let session: Session | undefined;

    client.getSession().subscribe((value) => (session = value));

    const request = http.expectOne(`${TEST_API_BASE_URL}/auth/session`);
    expect(request.request.method).toBe('GET');

    request.flush(sessionDtoFixture);

    expect(session).toEqual({
      userId: sessionDtoFixture.userId,
      displayName: sessionDtoFixture.displayName,
      avatarUrl: sessionDtoFixture.avatarUrl,
      token: sessionDtoFixture.token,
      expiresAt: sessionDtoFixture.expiresAt,
    });
  });

  it('tolerates a trailing slash in API_BASE_URL', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: `${TEST_API_BASE_URL}/` },
      ],
    });

    TestBed.inject(AuthClient).getSession().subscribe();

    http = TestBed.inject(HttpTestingController);
    http.expectOne(`${TEST_API_BASE_URL}/auth/session`).flush(sessionDtoFixture);
    http.verify();
  });
});
