import type { Channel } from '../models/channel';
import type { LiveStatusSnapshot } from '../models/live-status';
import type { ChannelDto, FollowingDto, LiveStatusDto } from './product-api.dto';

/**
 * Chat availability is not part of `ChannelDto`; the chat endpoint is the
 * authoritative source (US6). Until then a followed channel is presumed to have
 * chat so the main panel can render (FR-024).
 */
const DEFAULT_CHAT_AVAILABILITY = 'available' as const;

/** Maps one `ChannelDto` of `GET /me/following` to a domain `Channel`. */
export function mapChannelDto(dto: ChannelDto): Channel {
  return {
    login: dto.login,
    displayName: dto.displayName,
    thumbnailUrl: dto.thumbnailUrl ?? null,
    liveStatus: dto.isLive ? 'live' : 'offline',
    title: dto.title ?? null,
    viewerCount: dto.viewerCount ?? null,
    category: dto.category ?? null,
    chatAvailability: DEFAULT_CHAT_AVAILABILITY,
  };
}

/** Maps `GET /me/following` to the list of followed channels (FR-004). */
export function mapFollowingDto(dto: FollowingDto): Channel[] {
  return dto.channels.map(mapChannelDto);
}

/**
 * Maps `GET /channels/{login}/live` to a live-status snapshot (FR-007). Fields
 * the endpoint omits are preserved from the channel currently in state.
 */
export function mapLiveStatusDto(dto: LiveStatusDto, current?: Channel): LiveStatusSnapshot {
  return {
    login: dto.login,
    liveStatus: dto.isLive ? 'live' : 'offline',
    title: dto.title ?? null,
    viewerCount: dto.viewerCount ?? null,
    thumbnailUrl: dto.thumbnailUrl ?? current?.thumbnailUrl ?? null,
    category: dto.category ?? current?.category ?? null,
    chatAvailability:
      dto.chatAvailability ?? current?.chatAvailability ?? DEFAULT_CHAT_AVAILABILITY,
  };
}
