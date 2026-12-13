import { Injectable } from '@angular/core';
import { apiUrl } from '../../data/api-url';
import { AUTH_CALLBACK_ROUTE, AUTH_LOGIN_PATH } from '../config/app-config';

/**
 * OAuth redirect helpers (research.md R1 / contracts/auth-api.md).
 *
 * The SPA never performs the Twitch token exchange: the login button only
 * navigates the browser to the ProductAPI entry point, which brokers the
 * Authorization Code Grant Flow and redirects back to {@link AUTH_CALLBACK_ROUTE}.
 */

/** Parameters received on the OAuth callback redirect. */
export interface OAuthCallback {
  error: string | null;
  code: string | null;
  state: string | null;
}

/**
 * Builds the ProductAPI URL that starts the Twitch authorization flow, e.g.
 * `${baseUrl}/auth/login?redirect_uri=<spa>/login/callback`.
 */
export function buildLoginRedirectUrl(baseUrl: string, redirectUri: string): string {
  const params = new URLSearchParams({ redirect_uri: redirectUri });

  return `${apiUrl(baseUrl, AUTH_LOGIN_PATH)}?${params.toString()}`;
}

/** Resolves the absolute SPA callback URI from the document base URI. */
export function callbackRedirectUri(baseUri: string): string {
  return new URL(AUTH_CALLBACK_ROUTE, baseUri).toString();
}

/** Extracts the OAuth callback parameters from a query string. */
export function parseOAuthCallback(search: string): OAuthCallback {
  const params = new URLSearchParams(search);

  return {
    error: params.get('error'),
    code: params.get('code'),
    state: params.get('state'),
  };
}

/** Reads the callback parameters from Angular's `queryParamMap`. */
export function callbackFromQueryParams(params: {
  get(name: string): string | null;
}): OAuthCallback {
  return {
    error: params.get('error'),
    code: params.get('code'),
    state: params.get('state'),
  };
}

/**
 * Navigates the browser to the external authorization flow. Isolated behind an
 * injectable seam so `AuthStore` and its specs never touch `window.location`.
 */
@Injectable({ providedIn: 'root' })
export class OAuthRedirector {
  redirect(url: string): void {
    if (typeof window !== 'undefined') {
      window.location.assign(url);
    }
  }
}
