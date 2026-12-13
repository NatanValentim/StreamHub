import { jest } from '@jest/globals';
import { createFollowingService } from './following.service.mjs';

describe('following.service', () => {
  it('combines followed channels with live streams (FR-009)', async () => {
    const twitchClient = {
      getFollowedChannels: jest.fn().mockResolvedValue([
        { id: 'u1', login: 'shroud', displayName: 'Shroud' },
        { id: 'u2', login: 'ninja', displayName: 'Ninja' },
      ]),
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
    const service = createFollowingService({ twitchClient });

    const channels = await service.getFollowing({ userId: 'me', twitchAccessToken: 'tok' });

    expect(twitchClient.getStreams).toHaveBeenCalledWith('tok', { userIds: ['u1', 'u2'] });
    expect(channels).toEqual([
      {
        login: 'shroud',
        displayName: 'Shroud',
        thumbnailUrl: 'https://img/live.jpg',
        isLive: true,
        title: 'Ranked',
        viewerCount: 100,
        category: 'Just Chatting',
      },
      {
        login: 'ninja',
        displayName: 'Ninja',
        thumbnailUrl: null,
        isLive: false,
        title: null,
        viewerCount: null,
        category: null,
      },
    ]);
  });

  it('returns an empty list when no channels are followed', async () => {
    const twitchClient = {
      getFollowedChannels: jest.fn().mockResolvedValue([]),
      getStreams: jest.fn(),
    };
    const service = createFollowingService({ twitchClient });

    const channels = await service.getFollowing({ userId: 'me', twitchAccessToken: 'tok' });

    expect(channels).toEqual([]);
    expect(twitchClient.getStreams).not.toHaveBeenCalled();
  });
});
