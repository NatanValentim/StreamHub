import type { Channel } from './channel';

/**
 * Derived position of a channel in the hub grid (data-model.md → StreamSlot).
 * Never persisted.
 */
export interface StreamSlot {
  channel: Channel;
  role: 'main' | 'secondary';
  /** Secondary streams are always muted (FR-019). */
  muted: boolean;
  /** Secondary streams are always 360p (FR-019). */
  quality: 'default' | '360p';
}
