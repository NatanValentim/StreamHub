import { jest } from '@jest/globals';
import { createLiveService } from './live.service.mjs';

describe('live.service', () => {
  it('returns live status when the channel is streaming (FR-010)', async () => {
    const twitchClient = {
      getStreams: jest.fn().mockResolvedValue([
        {
          userId: 'u1',
          login: 'shroud',
          gameName: 'Just Chatting',
          title: 'Ranked',
          viewerCount: 100,
          thumbnailUrl: 'https://img/live.jpg',
        },
      ]),
    };
    const service = createLiveService({ twitchClient });

    const live = await service.getLiveStatus({ twitchAccessToken: 'tok' }, 'shroud');

    expect(twitchClient.getStreams).toHaveBeenCalledWith('tok', { logins: ['shroud'] });
    expect(live).toEqual({
      login: 'shroud',
      isLive: true,
      title: 'Ranked',
      viewerCount: 100,
      thumbnailUrl: 'https://img/live.jpg',
      category: 'Just Chatting',
    });
  });

  it('returns offline status when the channel is not streaming', async () => {
    const twitchClient = { getStreams: jest.fn().mockResolvedValue([]) };
    const service = createLiveService({ twitchClient });

    const live = await service.getLiveStatus({ twitchAccessToken: 'tok' }, 'shroud');

    expect(live).toEqual({
      login: 'shroud',
      isLive: false,
      title: null,
      viewerCount: null,
      thumbnailUrl: null,
      category: null,
    });
  });
});
