import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { API_BASE_URL } from '../core/config/app-config';
import type { SessionDto } from '../domain/mappers/product-api.dto';
import { mapSessionDto } from '../domain/mappers/session.mapper';
import type { Session } from '../domain/models/session';
import { apiUrl } from './api-url';

/**
 * Transport-only client for ProductAPI authentication
 * (contracts/auth-api.md §1). No business rule lives here (Constituição II).
 *
 * There is no `login()` call: the OAuth Authorization Code flow is a browser
 * redirect brokered by the ProductAPI (research.md R1). After the redirect, the
 * SPA rehydrates the session with `GET /auth/session`.
 */
@Injectable({ providedIn: 'root' })
export class AuthClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /**
   * `GET /auth/session` — returns the session established by the ProductAPI
   * after the OAuth callback, including the opaque product session token.
   */
  getSession(): Observable<Session> {
    // `withCredentials` sends the HttpOnly session cookie set by the ProductAPI
    // during the OAuth redirect, which is how the first post-callback call is
    // identified before the Bearer token is available (research.md R1/R2).
    return this.http
      .get<SessionDto>(apiUrl(this.baseUrl, '/auth/session'), { withCredentials: true })
      .pipe(map(mapSessionDto));
  }
}
