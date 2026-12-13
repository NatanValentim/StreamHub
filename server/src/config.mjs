import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');

/**
 * Loads the environment files from the repository root BEFORE reading config.
 *
 * `process.loadEnvFile` never overwrites a variable already present in
 * `process.env`, so we load the most specific file first and the base `.env`
 * last. That yields the precedence:
 *
 *   process env (host/platform)  >  .env.<NODE_ENV>  >  .env
 *
 * Credentials injected by the hosting platform therefore always win, while
 * locally `.env.development` / `.env.production` still override a shared `.env`.
 */
function loadEnvFile(filename) {
  const filePath = path.join(repoRoot, filename);
  if (existsSync(filePath)) {
    process.loadEnvFile(filePath);
  }
}

loadEnvFile(`.env.${process.env.NODE_ENV ?? 'development'}`);
loadEnvFile('.env');

function int(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const productApiBaseUrl = process.env.PRODUCT_API_BASE_URL ?? 'http://localhost:3000';

/**
 * ProductAPI runtime configuration (server-side only). The SPA never receives
 * these values; the Twitch secret is consumed exclusively by the token exchange.
 */
export const config = {
  port: int(process.env.PORT, 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
  spaCallback: process.env.SPA_CALLBACK ?? 'http://localhost:4200/login/callback',
  dbPath: process.env.SESSION_DB ?? path.join(here, '..', 'data', 'sessions.db'),
  sessionCookieName: process.env.SESSION_COOKIE ?? 'streamhub_session',
  sessionTtlMs: int(process.env.SESSION_TTL_MS, 7 * DAY_MS),
  twitchClientId: process.env.TWITCH_CLIENT_ID ?? '',
  twitchClientSecret: process.env.TWITCH_CLIENT_SECRET ?? '',
  twitchAuthorizeUrl: process.env.TWITCH_AUTHORIZE_URL ?? 'https://id.twitch.tv/oauth2/authorize',
  twitchTokenUrl: process.env.TWITCH_TOKEN_URL ?? 'https://id.twitch.tv/oauth2/token',
  twitchValidateUrl: process.env.TWITCH_VALIDATE_URL ?? 'https://id.twitch.tv/oauth2/validate',
  twitchApiUrl: process.env.TWITCH_API_URL ?? 'https://api.twitch.tv/helix',
  twitchScope: process.env.TWITCH_SCOPE ?? 'user:read:follows',
  productApiBaseUrl,
  productApiCallbackUrl: `${productApiBaseUrl}/auth/callback`,
};

// Fail fast in production: the Twitch credentials come from the hosting
// platform's environment, so a missing secret here means a misconfigured
// deploy. Crash at boot with a clear message instead of failing later during
// the token exchange.
if (process.env.NODE_ENV === 'production') {
  const missing = [];
  if (!config.twitchClientId) missing.push('TWITCH_CLIENT_ID');
  if (!config.twitchClientSecret) missing.push('TWITCH_CLIENT_SECRET');
  if (missing.length > 0) {
    throw new Error(
      `ProductAPI is missing required production environment variable(s): ${missing.join(', ')}. ` +
        'Set them via the hosting platform (environment variables / secret manager).',
    );
  }
}
