import { config } from '../config.mjs';
import { createSession } from '../session.mjs';
import { buildAuthorizeUrl, generateState } from './oauth.mjs';

const LOGIN_CANCELLED_MESSAGE = 'Autorização cancelada. Tente novamente.';
const LOGIN_INVALID_MESSAGE = 'Não foi possível concluir o login.';
const UPSTREAM_TIMEOUT_MESSAGE = 'Serviço da Twitch indisponível. Tente novamente.';
const UNAUTHENTICATED_MESSAGE = 'Sua sessão expirou. Entre novamente para continuar.';

/**
 * Authentication business rules (Constituição II): starts the Twitch
 * Authorization Code flow and completes the login after the callback.
 */
export function createAuthService({ twitchClient, db }) {
  /** Builds the Twitch authorize URL plus a fresh CSRF `state` (FR-002/FR-003). */
  function startLogin() {
    const state = generateState();
    const authorizeUrl = buildAuthorizeUrl({
      authorizeUrl: config.twitchAuthorizeUrl,
      clientId: config.twitchClientId,
      redirectUri: config.productApiCallbackUrl,
      scope: config.twitchScope,
      state,
    });

    return { authorizeUrl, state };
  }

  /**
   * Completes the login after the Twitch callback (FR-003/FR-004). Exchanges
   * the code, fetches the user and persists a session. Throws an `AppError`-like
   * object (`code`/`message`/`httpStatus`) on any failure.
   */
  async function completeLogin(callback, expectedState) {
    if (callback.error) {
      throw mapCallbackError(callback.error);
    }

    if (!callback.state || callback.state !== expectedState) {
      throw authError('AUTH_INVALID', LOGIN_INVALID_MESSAGE, 400);
    }

    if (!callback.code) {
      throw authError('AUTH_INVALID', LOGIN_INVALID_MESSAGE, 400);
    }

    try {
      const tokens = await twitchClient.exchangeAuthorizationCode(
        callback.code,
        config.productApiCallbackUrl,
      );
      const user = await twitchClient.fetchUser(tokens.accessToken);

      const session = createSession({
        userId: user.userId,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        twitchAccessToken: tokens.accessToken,
        twitchRefreshToken: tokens.refreshToken,
        scope: tokens.scope,
      });

      db.saveSession(session);
      return session;
    } catch (error) {
      if (error.code) {
        throw error;
      }
      if (error.status === 401) {
        throw authError('AUTH_INVALID', LOGIN_INVALID_MESSAGE, 400);
      }
      throw authError('UPSTREAM_TIMEOUT', UPSTREAM_TIMEOUT_MESSAGE, 504);
    }
  }

  /**
   * Validates a session token and returns the session, or `null` when the token
   * is missing, unknown, expired or its Twitch token was revoked (FR-006).
   * Expired/revoked sessions are removed. The Twitch token is checked
   * server-to-server via `/oauth2/validate` (research.md R6); a transient
   * failure keeps the session (fail-open) so a Twitch outage doesn't log out.
   */
  async function getSession(token) {
    if (!token) {
      return null;
    }

    const session = db.getSessionByToken(token);
    if (!session) {
      return null;
    }

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      db.removeSession(session.token);
      return null;
    }

    if (session.twitchAccessToken) {
      const twitchValid = await twitchClient.validateToken(session.twitchAccessToken);
      if (!twitchValid) {
        db.removeSession(session.token);
        return null;
      }
    }

    return session;
  }

  /** Revokes the session identified by `token` (FR-007). */
  function logout(token) {
    if (token) {
      db.removeSession(token);
    }
  }

  /**
   * Silently renews the session's Twitch tokens via `refresh_token` (FR-008).
   * Returns the updated session, persisted back to the database.
   */
  async function refreshSession(session) {
    if (!session?.twitchRefreshToken) {
      throw authError('UNAUTHENTICATED', UNAUTHENTICATED_MESSAGE, 401);
    }

    const tokens = await twitchClient.refreshAccessToken(session.twitchRefreshToken);
    const updated = {
      ...session,
      twitchAccessToken: tokens.accessToken,
      twitchRefreshToken: tokens.refreshToken ?? session.twitchRefreshToken,
      scope: tokens.scope ?? session.scope,
    };

    db.saveSession(updated);
    return updated;
  }

  return { startLogin, completeLogin, getSession, logout, refreshSession };
}

/** Maps the Twitch callback error to a pt-BR auth error (FR-004/CE01/CE02). */
function mapCallbackError(error) {
  const normalized = error.toLowerCase();

  if (normalized === 'access_denied' || normalized === 'cancelled') {
    return authError('AUTH_CANCELLED', LOGIN_CANCELLED_MESSAGE, 401);
  }

  return authError('AUTH_INVALID', LOGIN_INVALID_MESSAGE, 400);
}

function authError(code, message, httpStatus) {
  const error = new Error(message);
  error.code = code;
  error.httpStatus = httpStatus;
  error.retriable = true;
  return error;
}
