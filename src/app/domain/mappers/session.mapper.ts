import type { Session } from '../models/session';
import type { SessionDto } from './product-api.dto';

/**
 * Maps `GET /auth/session` to the domain `Session`.
 *
 * The ProductAPI returns the opaque product session token as part of the
 * session payload (contracts/auth-api.md §1); the browser never sees the
 * Twitch access/refresh tokens (research.md R1).
 */
export function mapSessionDto(dto: SessionDto): Session {
  return {
    userId: dto.userId,
    displayName: dto.displayName,
    avatarUrl: dto.avatarUrl ?? null,
    token: dto.token,
    expiresAt: dto.expiresAt,
  };
}
