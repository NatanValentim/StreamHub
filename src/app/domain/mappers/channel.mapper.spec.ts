import { mapChannelDto, mapLiveStatusDto } from './channel.mapper';
import type { ChannelDto, LiveStatusDto } from './product-api.dto';

describe('channel.mapper', () => {
  it('maps category from a live ChannelDto (FR-002)', () => {
    const dto: ChannelDto = {
      login: 'shroud',
      displayName: 'Shroud',
      thumbnailUrl: 'https://img/live.jpg',
      isLive: true,
      title: 'Ranked',
      viewerCount: 100,
      category: 'Just Chatting',
    };

    expect(mapChannelDto(dto)).toEqual({
      login: 'shroud',
      displayName: 'Shroud',
      thumbnailUrl: 'https://img/live.jpg',
      liveStatus: 'live',
      title: 'Ranked',
      viewerCount: 100,
      category: 'Just Chatting',
      chatAvailability: 'available',
    });
  });

  it('defaults category to null when the ChannelDto omits it (FR-003)', () => {
    const dto: ChannelDto = {
      login: 'ninja',
      displayName: 'Ninja',
      thumbnailUrl: null,
      isLive: false,
      title: null,
      viewerCount: null,
    };

    expect(mapChannelDto(dto).category).toBeNull();
  });

  it('maps category from a live LiveStatusDto (FR-002)', () => {
    const dto: LiveStatusDto = {
      login: 'shroud',
      isLive: true,
      title: 'Ranked',
      viewerCount: 100,
      thumbnailUrl: 'https://img/live.jpg',
      category: 'Just Chatting',
    };

    expect(mapLiveStatusDto(dto)).toEqual({
      login: 'shroud',
      liveStatus: 'live',
      title: 'Ranked',
      viewerCount: 100,
      thumbnailUrl: 'https://img/live.jpg',
      category: 'Just Chatting',
      chatAvailability: 'available',
    });
  });

  it('preserves the current category when the live-status DTO omits it (FR-002)', () => {
    const dto: LiveStatusDto = {
      login: 'shroud',
      isLive: true,
      title: 'Ranked',
      viewerCount: 100,
      thumbnailUrl: 'https://img/live.jpg',
    };

    const current = {
      login: 'shroud',
      displayName: 'Shroud',
      thumbnailUrl: 'https://img/live.jpg',
      liveStatus: 'live' as const,
      title: 'Ranked',
      viewerCount: 100,
      category: 'Just Chatting',
      chatAvailability: 'available' as const,
    };

    expect(mapLiveStatusDto(dto, current).category).toBe('Just Chatting');
  });

  it('defaults category to null for an offline live status (FR-003)', () => {
    const dto: LiveStatusDto = {
      login: 'ninja',
      isLive: false,
      title: null,
      viewerCount: null,
      thumbnailUrl: null,
      category: null,
    };

    expect(mapLiveStatusDto(dto).category).toBeNull();
  });
});
