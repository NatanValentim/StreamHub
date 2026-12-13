import {
  getAppToken,
  getSessionByToken,
  purgeExpiredSessions,
  removeSession,
  saveAppToken,
  saveSession,
} from './db.mjs';

describe('db (in-memory SQLite)', () => {
  it('persists and retrieves a session with Twitch tokens', () => {
    saveSession({
      token: 'tok-1',
      userId: 'tw-1',
      displayName: 'Namarava',
      avatarUrl: null,
      expiresAt: '2099-01-01T00:00:00Z',
      twitchAccessToken: 'tw-access',
      twitchRefreshToken: 'tw-refresh',
      scope: ['user:read:follows'],
    });

    expect(getSessionByToken('tok-1')).toEqual({
      token: 'tok-1',
      userId: 'tw-1',
      displayName: 'Namarava',
      avatarUrl: null,
      expiresAt: '2099-01-01T00:00:00Z',
      twitchAccessToken: 'tw-access',
      twitchRefreshToken: 'tw-refresh',
      scope: ['user:read:follows'],
    });
  });

  it('returns null Twitch fields when a session is saved without tokens', () => {
    saveSession({
      token: 'tok-2',
      userId: 'tw-2',
      displayName: 'Mock',
      avatarUrl: null,
      expiresAt: '2099-01-01T00:00:00Z',
    });

    expect(getSessionByToken('tok-2')).toMatchObject({
      twitchAccessToken: null,
      twitchRefreshToken: null,
      scope: [],
    });
  });

  it('removes a session', () => {
    saveSession({
      token: 'tok-3',
      userId: 'tw-3',
      displayName: 'X',
      avatarUrl: null,
      expiresAt: '2099-01-01T00:00:00Z',
    });

    removeSession('tok-3');

    expect(getSessionByToken('tok-3')).toBeNull();
  });

  it('purges expired sessions only', () => {
    saveSession({
      token: 'expired',
      userId: 'e',
      displayName: 'E',
      avatarUrl: null,
      expiresAt: '2000-01-01T00:00:00Z',
    });
    saveSession({
      token: 'valid',
      userId: 'v',
      displayName: 'V',
      avatarUrl: null,
      expiresAt: '2099-01-01T00:00:00Z',
    });

    purgeExpiredSessions(new Date().toISOString());

    expect(getSessionByToken('expired')).toBeNull();
    expect(getSessionByToken('valid')).not.toBeNull();
  });

  it('stores and retrieves the app access token', () => {
    saveAppToken({ accessToken: 'app-tok', expiresAt: '2099-01-01T00:00:00Z' });

    expect(getAppToken()).toEqual({ accessToken: 'app-tok', expiresAt: '2099-01-01T00:00:00Z' });
  });
});
