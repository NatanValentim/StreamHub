import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.mjs';

if (config.dbPath !== ':memory:') {
  mkdirSync(path.dirname(config.dbPath), { recursive: true });
}

const db = new DatabaseSync(config.dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    token        TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL,
    display_name TEXT NOT NULL,
    avatar_url   TEXT,
    expires_at   TEXT NOT NULL,
    created_at   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_tokens (
    access_token TEXT PRIMARY KEY,
    expires_at   TEXT NOT NULL,
    created_at   TEXT NOT NULL
  );
`);

// Migration: add the Twitch token columns to a `sessions` table created before
// the OAuth2 columns existed (data-model.md → Session).
const sessionColumns = db
  .prepare('PRAGMA table_info(sessions)')
  .all()
  .map((c) => c.name);
if (!sessionColumns.includes('twitch_access_token')) {
  db.exec('ALTER TABLE sessions ADD COLUMN twitch_access_token TEXT');
}
if (!sessionColumns.includes('twitch_refresh_token')) {
  db.exec('ALTER TABLE sessions ADD COLUMN twitch_refresh_token TEXT');
}
if (!sessionColumns.includes('scope')) {
  db.exec('ALTER TABLE sessions ADD COLUMN scope TEXT');
}

const insertSession = db.prepare(`
  INSERT INTO sessions (
    token, user_id, display_name, avatar_url, expires_at, created_at,
    twitch_access_token, twitch_refresh_token, scope
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const findSessionByToken = db.prepare(`
  SELECT token, user_id, display_name, avatar_url, expires_at,
         twitch_access_token, twitch_refresh_token, scope
  FROM sessions
  WHERE token = ?
`);

const deleteSession = db.prepare('DELETE FROM sessions WHERE token = ?');
const deleteExpired = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');

const upsertAppToken = db.prepare(`
  INSERT INTO app_tokens (access_token, expires_at, created_at)
  VALUES (?, ?, ?)
  ON CONFLICT(access_token) DO UPDATE SET
    expires_at = excluded.expires_at,
    created_at = excluded.created_at
`);

const findAppToken = db.prepare(`
  SELECT access_token, expires_at
  FROM app_tokens
  ORDER BY created_at DESC
  LIMIT 1
`);

/**
 * Persists a session (data-model.md → Session). The Twitch tokens are optional
 * and only present after the authorization-code exchange.
 */
export function saveSession(session) {
  insertSession.run(
    session.token,
    session.userId,
    session.displayName,
    session.avatarUrl,
    session.expiresAt,
    new Date().toISOString(),
    session.twitchAccessToken ?? null,
    session.twitchRefreshToken ?? null,
    session.scope ? JSON.stringify(session.scope) : null,
  );
}

/** Looks up a session by its opaque product token, or `null`. */
export function getSessionByToken(token) {
  const row = findSessionByToken.get(token);
  if (!row) {
    return null;
  }

  return {
    token: row.token,
    userId: row.user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    expiresAt: row.expires_at,
    twitchAccessToken: row.twitch_access_token,
    twitchRefreshToken: row.twitch_refresh_token,
    scope: row.scope ? JSON.parse(row.scope) : [],
  };
}

/** Deletes a session (logout / token rejection). */
export function removeSession(token) {
  deleteSession.run(token);
}

/** Removes sessions whose expiration has passed. */
export function purgeExpiredSessions(nowIso) {
  deleteExpired.run(nowIso);
}

/** Caches the server-side app access token (data-model.md → AppAccessToken). */
export function saveAppToken(appToken) {
  upsertAppToken.run(appToken.accessToken, appToken.expiresAt, new Date().toISOString());
}

/** Returns the most recently cached app access token, or `null`. */
export function getAppToken() {
  const row = findAppToken.get();
  if (!row) {
    return null;
  }

  return { accessToken: row.access_token, expiresAt: row.expires_at };
}

export function closeDb() {
  db.close();
}
