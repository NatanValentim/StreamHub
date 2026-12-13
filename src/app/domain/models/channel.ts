import type { ChatAvailability } from './chat-availability';
import type { LiveStatus } from './live-status';

/**
 * A followed channel (data-model.md → Channel). `login` is the natural key.
 */
export interface Channel {
  login: string;
  displayName: string;
  /** Missing or invalid URL renders the thumbnail placeholder (FR-008/CE05). */
  thumbnailUrl: string | null;
  liveStatus: LiveStatus;
  /** Only meaningful while live. */
  title: string | null;
  viewerCount: number | null;
  /** Twitch game/category (`game_name`); null when offline/unavailable (FR-002/FR-003). */
  category: string | null;
  chatAvailability: ChatAvailability;
}
