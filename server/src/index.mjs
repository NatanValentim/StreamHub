import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { config } from './config.mjs';
import * as db from './db.mjs';
import { createAuthService } from './auth/auth.service.mjs';
import { createTwitchClient } from './auth/twitch.client.mjs';
import { createCatalogService } from './data/catalog.service.mjs';
import { createChatService } from './data/chat.service.mjs';
import { createFollowingService } from './data/following.service.mjs';
import { createLiveService } from './data/live.service.mjs';
import { json, problem } from './http/problem-details.mjs';
import { parseCookies, sessionCookie } from './session.mjs';

const SESSION_COOKIE = config.sessionCookieName;
const OAUTH_STATE_COOKIE = 'streamhub_oauth_state';
const STATE_MAX_AGE_SECONDS = 600;

/** Issues a 302 redirect, optionally attaching headers (e.g. Set-Cookie). */
function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers });
  res.end();
}

/** Extracts a Bearer token from the Authorization header, if present. */
function bearerToken(req) {
  const header = req.headers.authorization;
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : null;
}

/** Resolves the current session token from the Bearer header or the HttpOnly cookie. */
function tokenForRequest(req) {
  const bearer = bearerToken(req);
  if (bearer) {
    return bearer;
  }

  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] ?? null;
}

/** Only the registered SPA callback may be redirected back to. */
function isAllowedCallback(uri) {
  try {
    const requested = new URL(uri);
    const allowed = new URL(config.spaCallback);
    return requested.origin === allowed.origin && requested.pathname === allowed.pathname;
  } catch {
    return false;
  }
}

/** Serializes the short-lived HttpOnly cookie carrying the OAuth `state`. */
function stateCookie(state) {
  return [
    `${OAUTH_STATE_COOKIE}=${encodeURIComponent(state)}`,
    'Path=/auth',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${STATE_MAX_AGE_SECONDS}`,
  ].join('; ');
}

/** Builds the request router for a given (possibly injected) Twitch client. */
export function createRouter({ twitchClient }) {
  const authService = createAuthService({ twitchClient, db });
  const catalogService = createCatalogService({ twitchClient });
  const followingService = createFollowingService({ twitchClient });
  const liveService = createLiveService({ twitchClient });
  const chatService = createChatService({ twitchClient });

  async function route(req, res) {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Vary', 'Origin');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      return json(res, 200, { status: 'ok' });
    }

    if (req.method === 'GET' && url.pathname === '/auth/login') {
      return handleLogin(res, url);
    }

    if (req.method === 'GET' && url.pathname === '/auth/callback') {
      return handleCallback(req, res, url);
    }

    if (req.method === 'GET' && url.pathname === '/auth/session') {
      return handleSession(req, res);
    }

    if (req.method === 'POST' && url.pathname === '/auth/logout') {
      return handleLogout(req, res);
    }

    if (req.method === 'GET' && url.pathname === '/me/following') {
      return handleFollowing(req, res);
    }

    const liveMatch = /^\/channels\/([^/]+)\/live$/.exec(url.pathname);
    if (req.method === 'GET' && liveMatch) {
      return handleLiveStatus(req, res, decodeURIComponent(liveMatch[1]));
    }

    const chatMatch = /^\/channels\/([^/]+)\/chat$/.exec(url.pathname);
    if (req.method === 'GET' && chatMatch) {
      return handleChat(req, res, decodeURIComponent(chatMatch[1]));
    }

    if (req.method === 'GET' && url.pathname === '/streams') {
      return handlePublicStreams(res);
    }

    if (req.method === 'GET' && url.pathname === '/categories') {
      return handlePublicCategories(res);
    }

    return problem(res, 404, 'NOT_FOUND', 'Rota não encontrada.');
  }

  /** `GET /auth/login` — starts the Twitch Authorization Code flow (FR-002). */
  async function handleLogin(res, url) {
    const redirectUri = url.searchParams.get('redirect_uri');
    if (!redirectUri || !isAllowedCallback(redirectUri)) {
      return problem(res, 400, 'VALIDATION', 'redirect_uri inválido ou não permitido.');
    }

    const { authorizeUrl, state } = authService.startLogin();
    return redirect(res, authorizeUrl, { 'Set-Cookie': stateCookie(state) });
  }

  /** `GET /auth/callback` — Twitch redirects here with `?code` or `?error` (FR-003/FR-004). */
  async function handleCallback(req, res, url) {
    const callback = {
      code: url.searchParams.get('code'),
      error: url.searchParams.get('error'),
      state: url.searchParams.get('state'),
    };
    const expectedState = parseCookies(req.headers.cookie)[OAUTH_STATE_COOKIE];

    try {
      const session = await authService.completeLogin(callback, expectedState);
      return redirect(res, config.spaCallback, { 'Set-Cookie': sessionCookie(session) });
    } catch (error) {
      const errorParam = error.code === 'AUTH_CANCELLED' ? 'cancelled' : 'invalid';
      return redirect(res, `${config.spaCallback}?error=${errorParam}`);
    }
  }

  /** `GET /auth/session` — returns the current session or 401 (FR-006). */
  async function handleSession(req, res) {
    const session = await authService.getSession(tokenForRequest(req));

    if (!session) {
      return problem(
        res,
        401,
        'UNAUTHENTICATED',
        'Sua sessão expirou. Entre novamente para continuar.',
      );
    }

    return json(res, 200, {
      token: session.token,
      userId: session.userId,
      displayName: session.displayName,
      avatarUrl: session.avatarUrl,
      expiresAt: session.expiresAt,
    });
  }

  /** `POST /auth/logout` — revokes the current session (FR-007). */
  async function handleLogout(req, res) {
    authService.logout(tokenForRequest(req));
    res.writeHead(204);
    res.end();
  }

  /** Returns the authenticated session, or writes a 401 and returns null. */
  async function requireSession(req, res) {
    const session = await authService.getSession(tokenForRequest(req));
    if (!session) {
      problem(res, 401, 'UNAUTHENTICATED', 'Sua sessão expirou. Entre novamente para continuar.');
      return null;
    }
    return session;
  }

  /** Maps a Twitch failure to a ProblemDetails response (FR-013). */
  function mapTwitchError(res, error) {
    if (error.status === 404) {
      return problem(res, 404, 'CHANNEL_NOT_FOUND', 'O canal solicitado não foi encontrado.');
    }
    if (error.status === 429) {
      return problem(
        res,
        429,
        'RATE_LIMITED',
        'Muitas solicitações em pouco tempo. Aguarde um instante.',
      );
    }
    return problem(
      res,
      504,
      'UPSTREAM_TIMEOUT',
      'Serviço da Twitch indisponível. Tente novamente.',
    );
  }

  /** `GET /me/following` — returns the spectator's followed channels (FR-009). */
  async function handleFollowing(req, res) {
    const session = await requireSession(req, res);
    if (!session) {
      return;
    }
    try {
      const channels = await followingService.getFollowing(session);
      return json(res, 200, { channels });
    } catch (error) {
      return mapTwitchError(res, error);
    }
  }

  /** `GET /channels/{login}/live` — returns a channel's live status (FR-010). */
  async function handleLiveStatus(req, res, login) {
    const session = await requireSession(req, res);
    if (!session) {
      return;
    }
    try {
      const live = await liveService.getLiveStatus(session, login);
      return json(res, 200, live);
    } catch (error) {
      return mapTwitchError(res, error);
    }
  }

  /** `GET /channels/{login}/chat` — returns chat availability (FR-011). */
  async function handleChat(req, res, login) {
    const session = await requireSession(req, res);
    if (!session) {
      return;
    }
    try {
      const chat = await chatService.getChatInfo(session, login);
      return json(res, 200, chat);
    } catch (error) {
      return mapTwitchError(res, error);
    }
  }

  /** `GET /streams` — public live streams via the app access token (FR-012). */
  async function handlePublicStreams(res) {
    try {
      const streams = await catalogService.getPublicStreams();
      return json(res, 200, { streams });
    } catch (error) {
      return mapTwitchError(res, error);
    }
  }

  /** `GET /categories` — public top categories via the app access token (FR-012). */
  async function handlePublicCategories(res) {
    try {
      const categories = await catalogService.getPublicCategories();
      return json(res, 200, { categories });
    } catch (error) {
      return mapTwitchError(res, error);
    }
  }

  return route;
}

/** Creates the HTTP server. Accepts a `twitchClient` override for tests. */
export function createServer(options = {}) {
  const twitchClient =
    options.twitchClient ??
    createTwitchClient({
      tokenUrl: config.twitchTokenUrl,
      validateUrl: config.twitchValidateUrl,
      clientId: config.twitchClientId,
      clientSecret: config.twitchClientSecret,
      apiUrl: config.twitchApiUrl,
      appTokenCache: { get: db.getAppToken, set: db.saveAppToken },
    });

  const route = createRouter({ twitchClient });

  return http.createServer((req, res) => {
    route(req, res).catch((error) => {
      console.error(error);
      if (!res.headersSent) {
        problem(res, 500, 'SERVER_ERROR', 'Erro interno do servidor.');
      }
    });
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const server = createServer();
  server.listen(config.port, () => {
    console.log(`ProductAPI escutando em http://localhost:${config.port}`);
  });
}
