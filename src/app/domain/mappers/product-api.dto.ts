import type { ChatAvailability } from '../../domain/models/chat-availability';

/**
 * DTOs of the ProductAPI (contracts/auth-api.md). Kept separate from the
 * domain models so the contract is the single coupling surface (R1).
 */

/** RFC 9457 ProblemDetails envelope (Constituição III / R4). */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
}

/**
 * `GET /auth/session` response body.
 *
 * `token` is the opaque product session token (not the Twitch access token,
 * which stays server-side in the ProductAPI). See data-model.md → Session.token.
 */
export interface SessionDto {
  token: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  expiresAt: string;
}

/** A followed channel inside `FollowingDto`. */
export interface ChannelDto {
  login: string;
  displayName: string;
  thumbnailUrl: string | null;
  isLive: boolean;
  title?: string | null;
  viewerCount?: number | null;
  category?: string | null;
}

/** `GET /me/following` response body. */
export interface FollowingDto {
  channels: ChannelDto[];
}

/** `GET /channels/{login}/live` response body. */
export interface LiveStatusDto {
  login: string;
  isLive: boolean;
  title?: string | null;
  viewerCount?: number | null;
  thumbnailUrl?: string | null;
  chatAvailability?: ChatAvailability | null;
  category?: string | null;
}

/** `GET /channels/{login}/chat` response body. */
export interface ChatInfoDto {
  login: string;
  availability: ChatAvailability;
}
