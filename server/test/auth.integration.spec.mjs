import { jest } from '@jest/globals';
import { createServer } from '../src/index.mjs';

const fakeTwitchClient = {
  exchangeAuthorizationCode: jest.fn().mockResolvedValue({
    accessToken: 'tw-access',
    refreshToken: 'tw-refresh',
    expiresIn: 3600,
    scope: ['user:read:follows'],
  }),
  fetchUser: jest.fn().mockResolvedValue({
    userId: 'tw-12345',
    displayName: 'Namarava',
    avatarUrl: null,
  }),
  validateToken: jest.fn().mockResolvedValue(true),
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

/** Extracts `name=value` pairs from a response's Set-Cookie headers. */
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

describe('auth endpoints (integration)', () => {
  it('GET /auth/login redirects to the Twitch authorization URL (FR-002)', async () => {
    const res = await fetch(
      `${baseUrl}/auth/login?redirect_uri=${encodeURIComponent('http://localhost:4200/login/callback')}`,
      { redirect: 'manual' },
    );

    expect(res.status).toBe(302);

    const location = res.headers.get('location');
    const params = new URL(location).searchParams;
    expect(location.startsWith('https://id.twitch.tv/oauth2/authorize?')).toBe(true);
    expect(params.get('response_type')).toBe('code');
    expect(params.get('scope')).toBe('user:read:follows');
    expect(params.get('state')).toBeTruthy();

    expect(cookieHeader(res).streamhub_oauth_state).toBeTruthy();
  });

  it('GET /auth/callback exchanges the code and establishes a session (happy path)', async () => {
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

    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.get('location')).toBe('http://localhost:4200/login/callback');
    const cbCookies = cookieHeader(cbRes);
    expect(cbCookies.streamhub_session).toBeTruthy();

    const sessionRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { cookie: `streamhub_session=${cbCookies.streamhub_session}` },
    });
    expect(sessionRes.status).toBe(200);
    const body = await sessionRes.json();
    expect(body.displayName).toBe('Namarava');
    expect(body.token).toBeTruthy();
  });

  it('GET /auth/callback redirects with error=cancelled on access_denied (FR-004)', async () => {
    const res = await fetch(`${baseUrl}/auth/callback?error=access_denied&state=xyz`, {
      redirect: 'manual',
      headers: { cookie: 'streamhub_oauth_state=xyz' },
    });

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(
      'http://localhost:4200/login/callback?error=cancelled',
    );
  });

  it('GET /auth/callback redirects with error=invalid without a code (CE05)', async () => {
    const res = await fetch(`${baseUrl}/auth/callback?state=xyz`, {
      redirect: 'manual',
      headers: { cookie: 'streamhub_oauth_state=xyz' },
    });

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('http://localhost:4200/login/callback?error=invalid');
  });

  it('POST /auth/logout revokes the session (FR-007)', async () => {
    // Establish a session via the happy path.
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
    const sessionToken = cookieHeader(cbRes).streamhub_session;
    expect(sessionToken).toBeTruthy();

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { cookie: `streamhub_session=${sessionToken}` },
    });
    expect(logoutRes.status).toBe(204);

    const sessionRes = await fetch(`${baseUrl}/auth/session`, {
      headers: { cookie: `streamhub_session=${sessionToken}` },
    });
    expect(sessionRes.status).toBe(401);
  });
});
