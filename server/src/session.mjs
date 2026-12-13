import crypto from 'node:crypto';
import { config } from './config.mjs';

/** Generates an opaque product session token (data-model.md → Session.token). */
export function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Creates an authenticated session from a Twitch user (data-model.md → Session).
 * The Twitch tokens stay server-side and are never returned to the SPA.
 */
export function createSession({
  userId,
  displayName,
  avatarUrl,
  twitchAccessToken,
  twitchRefreshToken,
  scope,
}) {
  const now = Date.now();
  return {
    token: generateToken(),
    userId,
    displayName,
    avatarUrl,
    expiresAt: new Date(now + config.sessionTtlMs).toISOString(),
    twitchAccessToken,
    twitchRefreshToken,
    scope,
  };
}

/** Serializes the HttpOnly cookie that carries the session token. */
export function sessionCookie(session) {
  const maxAge = Math.floor(config.sessionTtlMs / 1000);
  return [
    `${config.sessionCookieName}=${encodeURIComponent(session.token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ].join('; ');
}

/** Parses a raw `Cookie` header into a plain object. */
export function parseCookies(header) {
  const result = {};
  if (!header) {
    return result;
  }

  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) {
      continue;
    }
    const name = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    result[name] = decodeURIComponent(value);
  }

  return result;
}
