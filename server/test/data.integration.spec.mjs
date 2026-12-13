import { jest } from '@jest/globals';
import { createServer } from '../src/index.mjs';

const fakeTwitchClient = {
  exchangeAuthorizationCode: jest.fn().mockResolvedValue({
    accessToken: 'tw-access',
    refreshToken: 'tw-refresh',
    expiresIn: 3600,
    scope: ['user:read:follows'],
  }),
  fetchUser: jest
    .fn()
    .mockResolvedValue({ userId: 'tw-12345', displayName: 'Namarava', avatarUrl: null }),
  getFollowedChannels: jest
    .fn()
    .mockResolvedValue([{ id: 'u1', login: 'shroud', displayName: 'Shroud' }]),
  getStreams: jest.fn().mockResolvedValue([
    {
      userId: 'u1',
      login: 'shroud',
      title: 'Ranked',
      gameName: 'Just Chatting',
      viewerCount: 100,
      thumbnailUrl: 'https://img/live.jpg',
    },
  ]),
  getUsersByLogin: jest.fn().mockResolvedValue([{ id: 'u1', login: 'shroud' }]),
  getChatSettings: jest.fn().mockResolvedValue({ broadcaster_id: 'u1' }),
  validateToken: jest.fn().mockResolvedValue(true),
  getAppAccessToken: jest.fn().mockResolvedValue('app-tok'),
  getTopGames: jest
    .fn()
    .mockResolvedValue([{ id: 'g1', name: 'Just Chatting', boxArtUrl: 'https://img/box.jpg' }]),
};

let server;
let baseUrl;

beforeAll(async () => {
  server = createServer({ twitchClient: fakeTwitchClient });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function cookieHeader(response) {
  const setCookies =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')].filter(Boolean);

  const cookies = {};
  for (const sc of setCookies) {
    const pair = sc.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) {
      cookies[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
    }
  }
  return cookies;
}

/** Performs the mock-free login flow and returns the session cookie value. */
async function establishSession() {
  const loginRes = await fetch(
    `${baseUrl}/auth/login?redirect_uri=${encodeURIComponent('http://localhost:4200/login/callback')}`,
    { redirect: 'manual' },
  );
  const state = new URL(loginRes.headers.get('location')).searchParams.get('state');
  const loginCookies = cookieHeader(loginRes);

  const cbRes = await fetch(
    `${baseUrl}/auth/callback?code=code-abc&state=${encodeURIComponent(state)}`,
    {
      redirect: 'manual',
      headers: { cookie: `streamhub_oauth_state=${loginCookies.streamhub_oauth_state}` },
    },
  );
  return cookieHeader(cbRes).streamhub_session;
}

describe('data endpoints (integration)', () => {
  it('GET /me/following returns followed channels (FR-009)', async () => {
    const sessionToken = await establishSession();

    const res = await fetch(`${baseUrl}/me/following`, {
      headers: { cookie: `streamhub_session=${sessionToken}` },
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.channels).toEqual([
      {
        login: 'shroud',
        displayName: 'Shroud',
        thumbnailUrl: 'https://img/live.jpg',
        isLive: true,
        title: 'Ranked',
        category: 'Just Chatting',
        viewerCount: 100,
      },
    ]);
  });

  it('GET /channels/{login}/live returns the live status (FR-010)', async () => {
    const sessionToken = await establishSession();

    const res = await fetch(`${baseUrl}/channels/shroud/live`, {
      headers: { cookie: `streamhub_session=${sessionToken}` },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      login: 'shroud',
      isLive: true,
      title: 'Ranked',
      category: 'Just Chatting',
      viewerCount: 100,
      thumbnailUrl: 'https://img/live.jpg',
    });
  });

  it('GET /channels/{login}/chat returns chat availability (FR-011)', async () => {
    const sessionToken = await establishSession();

    const res = await fetch(`${baseUrl}/channels/shroud/chat`, {
      headers: { cookie: `streamhub_session=${sessionToken}` },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ login: 'shroud', availability: 'available' });
  });

  it('GET /streams returns public live streams without a session (FR-012)', async () => {
    const res = await fetch(`${baseUrl}/streams`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      streams: [
        {
          userId: 'u1',
          login: 'shroud',
          title: 'Ranked',
          viewerCount: 100,
          thumbnailUrl: 'https://img/live.jpg',
        },
      ],
    });
  });

  it('GET /categories returns public categories without a session (FR-012)', async () => {
    const res = await fetch(`${baseUrl}/categories`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      categories: [{ id: 'g1', name: 'Just Chatting', boxArtUrl: 'https://img/box.jpg' }],
    });
  });

  it('GET /me/following without a session returns 401 (FR-006)', async () => {
    const res = await fetch(`${baseUrl}/me/following`);
    expect(res.status).toBe(401);
  });
});
