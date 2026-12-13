import type { ChatAvailability } from './chat-availability';

/**
 * Live status of a followed channel (FR-006).
 */
export type LiveStatus = 'live' | 'offline';

/**
 * Derived update returned by the live-status endpoint. It carries only the
 * live-related fields, so the hub store can reconcile an existing Channel
 * without losing its display name (FR-007).
 */
export interface LiveStatusSnapshot {
  login: string;
  liveStatus: LiveStatus;
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  /** Twitch game/category (`game_name`); null when offline/unavailable (FR-002/FR-003). */
  category: string | null;
  chatAvailability: ChatAvailability;
}
