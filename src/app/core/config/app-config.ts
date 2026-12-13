import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/**
 * Base URL of the ProductAPI (R1). Read from the active Angular environment.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

/**
 * Tray auto-refresh interval in milliseconds (FR-007 / R9). Default 120000 (2 min).
 */
export const REFRESH_INTERVAL_MS = new InjectionToken<number>('REFRESH_INTERVAL_MS', {
  providedIn: 'root',
  factory: () => environment.refreshIntervalMs,
});

/**
 * ProductAPI endpoint that starts the Twitch OAuth Authorization Code flow
 * (contracts/auth-api.md → Fluxo de autorização).
 */
export const AUTH_LOGIN_PATH = '/auth/login';

/**
 * SPA route that receives the OAuth callback redirect (contracts/auth-api.md).
 */
export const AUTH_CALLBACK_ROUTE = '/login/callback';
