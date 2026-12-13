import { withRetry } from '../http/retry.mjs';

/**
 * Twitch HTTP client (server-side only). The `client_secret` is used only for
 * token exchanges and never reaches the SPA (research.md R1).
 */
export function createTwitchClient({
  tokenUrl,
  clientId,
  clientSecret,
  apiUrl,
  validateUrl = tokenUrl.replace(/\/token$/, '/validate'),
  fetchImpl = globalThis.fetch,
  appTokenCache = null,
}) {
  /** Builds the Helix request headers (Client-Id + Bearer). */
  function authHeaders(accessToken) {
    return { 'Client-Id': clientId, Authorization: `Bearer ${accessToken}` };
  }

  /** Exchanges an authorization `code` for user tokens (FR-003). */
  async function exchangeAuthorizationCode(code, redirectUri) {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    });

    const response = await withRetry(() =>
      fetchImpl(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }),
    );

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao trocar o código de autorização.');
    }

    const data = await response.json();

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      scope: Array.isArray(data.scope) ? data.scope : [],
    };
  }

  /** Fetches the authenticated Twitch user profile (FR-003). */
  async function fetchUser(accessToken) {
    const response = await withRetry(() =>
      fetchImpl(`${apiUrl}/users`, { headers: authHeaders(accessToken) }),
    );

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao buscar o usuário na Twitch.');
    }

    const data = await response.json();
    const user = data.data?.[0];
    if (!user) {
      throw httpError(404, 'Usuário da Twitch não encontrado.');
    }

    return {
      userId: user.id,
      displayName: user.display_name ?? user.login,
      avatarUrl: user.profile_image_url ?? null,
    };
  }

  /** Renews an expired user access token using the refresh token (FR-008). */
  async function refreshAccessToken(refreshToken) {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    const response = await withRetry(() =>
      fetchImpl(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }),
    );

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao renovar o token.');
    }

    const data = await response.json();

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      scope: Array.isArray(data.scope) ? data.scope : [],
    };
  }

  /**
   * Validates a Twitch access token server-to-server via `/oauth2/validate`
   * (research.md R6). Resolves `true` when the token is valid OR the check is
   * inconclusive (transient Twitch failure); `false` only on a definitive 401.
   */
  async function validateToken(accessToken) {
    try {
      const response = await fetchImpl(validateUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return response.status !== 401;
    } catch {
      return true;
    }
  }

  /** Lists the channels the user follows (FR-009). */
  async function getFollowedChannels(accessToken, userId) {
    const url = `${apiUrl}/channels/followed?user_id=${encodeURIComponent(userId)}&first=100`;
    const response = await withRetry(() => fetchImpl(url, { headers: authHeaders(accessToken) }));

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao buscar os canais seguidos.');
    }

    const data = await response.json();
    return (data.data ?? []).map((c) => ({
      id: c.broadcaster_id,
      login: c.broadcaster_login,
      displayName: c.broadcaster_name,
    }));
  }

  /** Lists live streams by user ids or logins (FR-009/FR-010). */
  async function getStreams(accessToken, query = {}) {
    const params = new URLSearchParams();
    for (const id of query.userIds ?? []) {
      params.append('user_id', id);
    }
    for (const login of query.logins ?? []) {
      params.append('user_login', login);
    }

    const url = `${apiUrl}/streams?${params.toString()}`;
    const response = await withRetry(() => fetchImpl(url, { headers: authHeaders(accessToken) }));

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao buscar streams.');
    }

    const data = await response.json();
    return (data.data ?? []).map((s) => ({
      userId: s.user_id,
      login: s.user_login,
      gameName: s.game_name,
      title: s.title,
      viewerCount: s.viewer_count,
      thumbnailUrl: s.thumbnail_url,
    }));
  }

  /** Lists the top games/categories by current viewership (FR-012). */
  async function getTopGames(accessToken, { first = 20 } = {}) {
    const url = `${apiUrl}/games/top?first=${first}`;
    const response = await withRetry(() => fetchImpl(url, { headers: authHeaders(accessToken) }));

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao buscar as categorias.');
    }

    const data = await response.json();
    return (data.data ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      boxArtUrl: g.box_art_url ?? null,
    }));
  }

  /** Looks up users by login (FR-011). */
  async function getUsersByLogin(accessToken, logins) {
    const params = new URLSearchParams();
    for (const login of logins) {
      params.append('login', login);
    }

    const url = `${apiUrl}/users?${params.toString()}`;
    const response = await withRetry(() => fetchImpl(url, { headers: authHeaders(accessToken) }));

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao buscar usuários.');
    }

    const data = await response.json();
    return (data.data ?? []).map((u) => ({
      id: u.id,
      login: u.login,
    }));
  }

  /** Fetches a broadcaster's chat settings, or `null` if chat is disabled (FR-011). */
  async function getChatSettings(accessToken, broadcasterId) {
    const url = `${apiUrl}/chat/settings?broadcaster_id=${encodeURIComponent(broadcasterId)}&moderator_id=${encodeURIComponent(broadcasterId)}`;
    const response = await withRetry(() => fetchImpl(url, { headers: authHeaders(accessToken) }));

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao buscar as configurações de chat.');
    }

    const data = await response.json();
    return data.data?.[0] ?? null;
  }

  /** Obtains (and caches) an app access token via client_credentials (FR-012). */
  async function getAppAccessToken() {
    const cached = appTokenCache?.get?.();
    if (cached && new Date(cached.expiresAt).getTime() > Date.now()) {
      return cached.accessToken;
    }

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    });

    const response = await withRetry(() =>
      fetchImpl(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }),
    );

    if (!response.ok) {
      throw httpError(response.status, 'Falha ao obter o app access token.');
    }

    const data = await response.json();
    const accessToken = data.access_token;
    const expiresIn = data.expires_in ?? 5356800;
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    appTokenCache?.set?.({ accessToken, expiresAt });
    return accessToken;
  }

  return {
    exchangeAuthorizationCode,
    fetchUser,
    refreshAccessToken,
    validateToken,
    getFollowedChannels,
    getStreams,
    getTopGames,
    getUsersByLogin,
    getChatSettings,
    getAppAccessToken,
  };
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
