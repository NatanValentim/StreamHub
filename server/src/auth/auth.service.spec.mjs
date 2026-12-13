import { jest } from '@jest/globals';
import { createAuthService } from './auth.service.mjs';

function setup(overrides = {}) {
  const twitchClient = {
    exchangeAuthorizationCode: jest.fn(),
    fetchUser: jest.fn(),
    refreshAccessToken: jest.fn(),
    validateToken: jest.fn().mockResolvedValue(true),
    ...overrides.twitchClient,
  };
  const db = {
    saveSession: jest.fn(),
    getSessionByToken: jest.fn(),
    removeSession: jest.fn(),
    ...overrides.db,
  };
  const service = createAuthService({ twitchClient, db });

  return { service, twitchClient, db };
}

describe('auth.service', () => {
  describe('startLogin', () => {
    it('returns a Twitch authorize URL and a fresh state (FR-002)', () => {
      const { service } = setup();
      const { authorizeUrl, state } = service.startLogin();

      expect(authorizeUrl.startsWith('https://id.twitch.tv/oauth2/authorize?')).toBe(true);
      expect(state).toHaveLength(64);

      const params = new URL(authorizeUrl).searchParams;
      expect(params.get('response_type')).toBe('code');
      expect(params.get('scope')).toBe('user:read:follows');
      expect(params.get('state')).toBe(state);
    });
  });

  describe('completeLogin', () => {
    it('exchanges the code and saves the session (FR-003)', async () => {
      const { service, twitchClient, db } = setup();
      twitchClient.exchangeAuthorizationCode.mockResolvedValue({
        accessToken: 'tw-a',
        refreshToken: 'tw-r',
        scope: ['user:read:follows'],
      });
      twitchClient.fetchUser.mockResolvedValue({
        userId: 'tw-1',
        displayName: 'Namarava',
        avatarUrl: null,
      });

      const session = await service.completeLogin({ code: 'code', error: null, state: 'st' }, 'st');

      expect(twitchClient.exchangeAuthorizationCode).toHaveBeenCalledWith(
        'code',
        expect.stringContaining('/auth/callback'),
      );
      expect(twitchClient.fetchUser).toHaveBeenCalledWith('tw-a');
      expect(db.saveSession).toHaveBeenCalledTimes(1);
      expect(session).toMatchObject({
        displayName: 'Namarava',
        twitchAccessToken: 'tw-a',
        twitchRefreshToken: 'tw-r',
      });
    });

    it('maps access_denied to AUTH_CANCELLED (FR-004/CE01)', async () => {
      const { service } = setup();

      await expect(
        service.completeLogin({ code: null, error: 'access_denied', state: 'st' }, 'st'),
      ).rejects.toMatchObject({ code: 'AUTH_CANCELLED', httpStatus: 401 });
    });

    it('rejects a state mismatch as AUTH_INVALID (CE05)', async () => {
      const { service } = setup();

      await expect(
        service.completeLogin({ code: 'code', error: null, state: 'bad' }, 'expected'),
      ).rejects.toMatchObject({ code: 'AUTH_INVALID', httpStatus: 400 });
    });

    it('rejects a missing code as AUTH_INVALID (CE05)', async () => {
      const { service } = setup();

      await expect(
        service.completeLogin({ code: null, error: null, state: 'st' }, 'st'),
      ).rejects.toMatchObject({ code: 'AUTH_INVALID' });
    });

    it('maps a 401 token exchange failure to AUTH_INVALID', async () => {
      const { service, twitchClient } = setup();
      twitchClient.exchangeAuthorizationCode.mockRejectedValue({ status: 401 });

      await expect(
        service.completeLogin({ code: 'code', error: null, state: 'st' }, 'st'),
      ).rejects.toMatchObject({ code: 'AUTH_INVALID', httpStatus: 400 });
    });

    it('maps a Twitch failure to UPSTREAM_TIMEOUT (CE04)', async () => {
      const { service, twitchClient } = setup();
      twitchClient.exchangeAuthorizationCode.mockRejectedValue({ status: 504 });

      await expect(
        service.completeLogin({ code: 'code', error: null, state: 'st' }, 'st'),
      ).rejects.toMatchObject({ code: 'UPSTREAM_TIMEOUT', httpStatus: 504 });
    });
  });

  describe('getSession', () => {
    it('returns the session for a valid, unexpired token (FR-006)', async () => {
      const { service, db } = setup();
      db.getSessionByToken.mockReturnValue({
        token: 'tok',
        expiresAt: '2099-01-01T00:00:00Z',
        twitchAccessToken: 'tw-access',
      });

      await expect(service.getSession('tok')).resolves.toEqual({
        token: 'tok',
        expiresAt: '2099-01-01T00:00:00Z',
        twitchAccessToken: 'tw-access',
      });
    });

    it('returns null for a missing token', async () => {
      const { service } = setup();

      await expect(service.getSession(null)).resolves.toBeNull();
    });

    it('returns null and revokes an expired session (FR-006)', async () => {
      const { service, db } = setup();
      db.getSessionByToken.mockReturnValue({ token: 'tok', expiresAt: '2000-01-01T00:00:00Z' });

      await expect(service.getSession('tok')).resolves.toBeNull();
      expect(db.removeSession).toHaveBeenCalledWith('tok');
    });

    it('revokes the session when the Twitch token is rejected (FR-006/R6)', async () => {
      const { service, twitchClient, db } = setup();
      db.getSessionByToken.mockReturnValue({
        token: 'tok',
        expiresAt: '2099-01-01T00:00:00Z',
        twitchAccessToken: 'tw-access',
      });
      twitchClient.validateToken.mockResolvedValue(false);

      await expect(service.getSession('tok')).resolves.toBeNull();
      expect(twitchClient.validateToken).toHaveBeenCalledWith('tw-access');
      expect(db.removeSession).toHaveBeenCalledWith('tok');
    });

    it('keeps the session when Twitch validation is inconclusive (FR-006/R6)', async () => {
      const { service, twitchClient, db } = setup();
      db.getSessionByToken.mockReturnValue({
        token: 'tok',
        expiresAt: '2099-01-01T00:00:00Z',
        twitchAccessToken: 'tw-access',
      });
      twitchClient.validateToken.mockResolvedValue(true);

      await expect(service.getSession('tok')).resolves.toMatchObject({ token: 'tok' });
    });
  });

  describe('logout', () => {
    it('revokes the session token (FR-007)', () => {
      const { service, db } = setup();

      service.logout('tok');

      expect(db.removeSession).toHaveBeenCalledWith('tok');
    });
  });

  describe('refreshSession', () => {
    it('renews tokens and persists the updated session (FR-008)', async () => {
      const { service, twitchClient, db } = setup();
      twitchClient.refreshAccessToken.mockResolvedValue({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        scope: ['user:read:follows'],
      });
      const session = {
        token: 'tok',
        userId: 'tw-1',
        displayName: 'Namarava',
        avatarUrl: null,
        expiresAt: '2099-01-01T00:00:00Z',
        twitchAccessToken: 'old-access',
        twitchRefreshToken: 'old-refresh',
        scope: ['user:read:follows'],
      };

      const updated = await service.refreshSession(session);

      expect(twitchClient.refreshAccessToken).toHaveBeenCalledWith('old-refresh');
      expect(db.saveSession).toHaveBeenCalledWith(
        expect.objectContaining({
          twitchAccessToken: 'new-access',
          twitchRefreshToken: 'new-refresh',
        }),
      );
      expect(updated.twitchAccessToken).toBe('new-access');
    });

    it('throws UNAUTHENTICATED without a refresh token', async () => {
      const { service } = setup();

      await expect(
        service.refreshSession({ token: 'tok', twitchRefreshToken: null }),
      ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', httpStatus: 401 });
    });
  });
});
