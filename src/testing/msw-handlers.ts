import type {
  ChatInfoDto,
  FollowingDto,
  LiveStatusDto,
  ProblemDetails,
  SessionDto,
} from '../app/domain/mappers/product-api.dto';

/**
 * ProductAPI fixtures for tests and local development (R11 / T030).
 *
 * The project intentionally does not depend on MSW (R11): these are plain,
 * typed fixtures and ProblemDetails helpers consumed by Jest specs or an
 * optional development interceptor. No runtime code imports this module.
 */

/** Base URL used by client specs; keeps assertions readable. */
export const TEST_API_BASE_URL = 'https://productapi.test';

/** A session that never expires during tests; `token` is the product session token. */
export const sessionDtoFixture: SessionDto = {
  token: 'opaque-test-token',
  userId: 'tw-12345',
  displayName: 'Namarava',
  avatarUrl: 'https://static-cdn.test/avatar/namarava.png',
  expiresAt: '2099-12-31T23:59:59Z',
};

/**
 * `GET /me/following` with the minimum fixture required by the quickstart:
 * three channels, two live with thumbnails, one offline with a null thumbnail
 * (FR-008/CE05).
 */
export const followingDtoFixture: FollowingDto = {
  channels: [
    {
      login: 'shroud',
      displayName: 'shroud',
      thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
      isLive: true,
      title: 'Ranked',
      category: 'Just Chatting',
      viewerCount: 12345,
    },
    {
      login: 'gaules',
      displayName: 'Gaules',
      thumbnailUrl: 'https://static-cdn.test/gaules.jpg',
      isLive: true,
      title: 'CS2 — Major',
      category: 'Counter-Strike',
      viewerCount: 54321,
    },
    {
      login: 'ninja',
      displayName: 'Ninja',
      thumbnailUrl: null,
      isLive: false,
      title: null,
      category: null,
      viewerCount: null,
    },
  ],
};

/** `GET /me/following` when the spectator follows no channels (FR-009/CE03). */
export const emptyFollowingDtoFixture: FollowingDto = { channels: [] };

/**
 * `GET /me/following` with 10 channels (mix of live and offline) and Twitch
 * template thumbnails (`{width}x{height}`) — exercises the tray ordering and
 * pagination fixtures (FR-006/FR-007/FR-010).
 */
export const manyFollowingDtoFixture: FollowingDto = {
  channels: [
    {
      login: 'off-1',
      displayName: 'Off 1',
      thumbnailUrl: null,
      isLive: false,
      title: null,
      viewerCount: null,
    },
    {
      login: 'live-1',
      displayName: 'Live 1',
      thumbnailUrl:
        'https://static-cdn.jtvnw.net/previews-ttv/live_user_live-1-{width}x{height}.jpg',
      isLive: true,
      title: 'T1',
      viewerCount: 1,
    },
    {
      login: 'off-2',
      displayName: 'Off 2',
      thumbnailUrl: null,
      isLive: false,
      title: null,
      viewerCount: null,
    },
    {
      login: 'live-2',
      displayName: 'Live 2',
      thumbnailUrl:
        'https://static-cdn.jtvnw.net/previews-ttv/live_user_live-2-{width}x{height}.jpg',
      isLive: true,
      title: 'T2',
      viewerCount: 2,
    },
    {
      login: 'live-3',
      displayName: 'Live 3',
      thumbnailUrl:
        'https://static-cdn.jtvnw.net/previews-ttv/live_user_live-3-{width}x{height}.jpg',
      isLive: true,
      title: 'T3',
      viewerCount: 3,
    },
    {
      login: 'off-3',
      displayName: 'Off 3',
      thumbnailUrl: null,
      isLive: false,
      title: null,
      viewerCount: null,
    },
    {
      login: 'live-4',
      displayName: 'Live 4',
      thumbnailUrl:
        'https://static-cdn.jtvnw.net/previews-ttv/live_user_live-4-{width}x{height}.jpg',
      isLive: true,
      title: 'T4',
      viewerCount: 4,
    },
    {
      login: 'live-5',
      displayName: 'Live 5',
      thumbnailUrl:
        'https://static-cdn.jtvnw.net/previews-ttv/live_user_live-5-{width}x{height}.jpg',
      isLive: true,
      title: 'T5',
      viewerCount: 5,
    },
    {
      login: 'off-4',
      displayName: 'Off 4',
      thumbnailUrl: null,
      isLive: false,
      title: null,
      viewerCount: null,
    },
    {
      login: 'live-6',
      displayName: 'Live 6',
      thumbnailUrl:
        'https://static-cdn.jtvnw.net/previews-ttv/live_user_live-6-{width}x{height}.jpg',
      isLive: true,
      title: 'T6',
      viewerCount: 6,
    },
  ],
};

/** `GET /channels/{login}/live` for a live channel. */
export const liveStatusDtoFixture: LiveStatusDto = {
  login: 'shroud',
  isLive: true,
  title: 'Ranked',
  category: 'Just Chatting',
  viewerCount: 12345,
  thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
  chatAvailability: 'available',
};

/** `GET /channels/{login}/live` for an offline channel. */
export const offlineLiveStatusDtoFixture: LiveStatusDto = {
  login: 'ninja',
  isLive: false,
  title: null,
  category: null,
  viewerCount: null,
  thumbnailUrl: null,
  chatAvailability: 'unavailable',
};

/** `GET /channels/{login}/chat`. */
export const chatInfoDtoFixture: ChatInfoDto = {
  login: 'shroud',
  availability: 'available',
};

/** `GET /channels/gaules/chat` — live secondary chat used by multi-chat tests. */
export const gaulesChatInfoDtoFixture: ChatInfoDto = {
  login: 'gaules',
  availability: 'available',
};

/** Chat disabled by the broadcaster (FR-024/CE09). */
export const disabledChatInfoDtoFixture: ChatInfoDto = {
  login: 'ninja',
  availability: 'disabled',
};

/** Builds an RFC 9457 ProblemDetails body in pt-BR (Constituição III). */
export function problemDetailsFixture(
  status: number,
  code: string,
  detail: string,
  title = 'Não foi possível concluir a solicitação',
): ProblemDetails {
  return {
    type: `https://productapi.test/problems/${code.toLowerCase()}`,
    title,
    status,
    detail,
    code,
  };
}

/** 429 body used to exercise retry/backoff (CE06). */
export const rateLimitProblemFixture = problemDetailsFixture(
  429,
  'RATE_LIMITED',
  'Muitas solicitações em pouco tempo. Aguarde um instante e tente novamente.',
);

/** 504 body used to exercise retry/backoff (CE06). */
export const upstreamTimeoutProblemFixture = problemDetailsFixture(
  504,
  'UPSTREAM_TIMEOUT',
  'O serviço demorou para responder. Tente novamente.',
);

/** 400 ProblemDetails for the validation gate (Constituição III). */
export const validationProblemFixture = problemDetailsFixture(
  400,
  'VALIDATION',
  'O campo provider é obrigatório.',
  'Requisição inválida',
);
