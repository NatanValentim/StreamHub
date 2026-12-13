import { buildAuthorizeUrl, generateState, parseCallback } from './oauth.mjs';

describe('generateState', () => {
  it('returns a random 64-char hex token', () => {
    const a = generateState();
    const b = generateState();
    expect(a).toHaveLength(64);
    expect(a).not.toBe(b);
  });
});

describe('buildAuthorizeUrl', () => {
  it('builds the Twitch authorize URL with required params (FR-002)', () => {
    const url = buildAuthorizeUrl({
      authorizeUrl: 'https://id.twitch.tv/oauth2/authorize',
      clientId: 'client-123',
      redirectUri: 'http://localhost:3000/auth/callback',
      scope: 'user:read:follows',
      state: 'state-xyz',
    });

    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://id.twitch.tv/oauth2/authorize');
    expect(parsed.searchParams.get('response_type')).toBe('code');
    expect(parsed.searchParams.get('client_id')).toBe('client-123');
    expect(parsed.searchParams.get('redirect_uri')).toBe('http://localhost:3000/auth/callback');
    expect(parsed.searchParams.get('scope')).toBe('user:read:follows');
    expect(parsed.searchParams.get('state')).toBe('state-xyz');
  });
});

describe('parseCallback', () => {
  it('extracts code, error and state', () => {
    expect(parseCallback('?code=abc&state=xyz')).toEqual({
      code: 'abc',
      error: null,
      state: 'xyz',
    });
    expect(parseCallback('?error=access_denied&state=xyz')).toEqual({
      code: null,
      error: 'access_denied',
      state: 'xyz',
    });
  });
});
