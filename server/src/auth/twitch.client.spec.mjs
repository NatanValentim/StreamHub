import { jest } from '@jest/globals';
import { createTwitchClient } from './twitch.client.mjs';

function createClient(fetchImpl) {
  return createTwitchClient({
    tokenUrl: 'https://id.twitch.tv/oauth2/token',
    clientId: 'client-123',
    clientSecret: 'secret',
    apiUrl: 'https://api.twitch.tv/helix',
    fetchImpl,
  });
}

describe('twitch.client', () => {
  it('exchanges an authorization code for tokens (FR-003)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        access_token: 'tw-access',
        refresh_token: 'tw-refresh',
        expires_in: 3600,
        scope: ['user:read:follows'],
      }),
    });

    const tokens = await createClient(fetchImpl).exchangeAuthorizationCode(
      'code-abc',
      'http://localhost:3000/auth/callback',
    );

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://id.twitch.tv/oauth2/token');
    expect(options.method).toBe('POST');

    const body = new URLSearchParams(options.body);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('client_id')).toBe('client-123');
    expect(body.get('client_secret')).toBe('secret');
    expect(body.get('code')).toBe('code-abc');

    expect(tokens).toEqual({
      accessToken: 'tw-access',
      refreshToken: 'tw-refresh',
      expiresIn: 3600,
      scope: ['user:read:follows'],
    });
  });

  it('fetches the authenticated Twitch user with Client-Id + Bearer headers', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          {
            id: 'tw-1',
            login: 'namarava',
            display_name: 'Namarava',
            profile_image_url: 'https://img/x.png',
          },
        ],
      }),
    });

    const user = await createClient(fetchImpl).fetchUser('tw-access');

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.twitch.tv/helix/users',
      expect.objectContaining({
        headers: expect.objectContaining({
          'Client-Id': 'client-123',
          Authorization: 'Bearer tw-access',
        }),
      }),
    );
    expect(user).toEqual({
      userId: 'tw-1',
      displayName: 'Namarava',
      avatarUrl: 'https://img/x.png',
    });
  });

  it('throws a status-carrying error on a non-2xx response', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 401 });

    await expect(
      createClient(fetchImpl).exchangeAuthorizationCode('bad', 'http://x'),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('renews an access token via refresh_token (FR-008)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        scope: ['user:read:follows'],
      }),
    });

    const tokens = await createClient(fetchImpl).refreshAccessToken('old-refresh');

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://id.twitch.tv/oauth2/token');
    const body = new URLSearchParams(options.body);
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('old-refresh');
    expect(tokens).toEqual({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      scope: ['user:read:follows'],
    });
  });

  it('caches and reuses the app access token (FR-012)', async () => {
    const cache = { get: jest.fn().mockReturnValue(null), set: jest.fn() };
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: 'app-tok', expires_in: 5356800 }),
    });

    const client = createTwitchClient({
      tokenUrl: 'https://id.twitch.tv/oauth2/token',
      clientId: 'client-123',
      clientSecret: 'secret',
      apiUrl: 'https://api.twitch.tv/helix',
      fetchImpl,
      appTokenCache: cache,
    });

    await expect(client.getAppAccessToken()).resolves.toBe('app-tok');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(cache.set).toHaveBeenCalledWith(expect.objectContaining({ accessToken: 'app-tok' }));

    cache.get.mockReturnValue({ accessToken: 'cached-tok', expiresAt: '2099-01-01T00:00:00Z' });
    await expect(client.getAppAccessToken()).resolves.toBe('cached-tok');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('validates a token as valid on a 200 response (R6)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true, status: 200 });

    await expect(createClient(fetchImpl).validateToken('tw-access')).resolves.toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://id.twitch.tv/oauth2/validate',
      expect.objectContaining({ headers: { Authorization: 'Bearer tw-access' } }),
    );
  });

  it('validates a token as invalid on a 401 response (R6)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 401 });

    await expect(createClient(fetchImpl).validateToken('tw-access')).resolves.toBe(false);
  });

  it('treats a network failure as inconclusive and keeps the token valid (R6)', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('ECONNRESET'));

    await expect(createClient(fetchImpl).validateToken('tw-access')).resolves.toBe(true);
  });

  it('lists top games with Client-Id + Bearer headers (FR-012)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ id: 'g1', name: 'Just Chatting', box_art_url: 'https://img/box.jpg' }],
      }),
    });

    const games = await createClient(fetchImpl).getTopGames('app-tok');

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.twitch.tv/helix/games/top?first=20',
      expect.objectContaining({
        headers: expect.objectContaining({
          'Client-Id': 'client-123',
          Authorization: 'Bearer app-tok',
        }),
      }),
    );
    expect(games).toEqual([{ id: 'g1', name: 'Just Chatting', boxArtUrl: 'https://img/box.jpg' }]);
  });
});
