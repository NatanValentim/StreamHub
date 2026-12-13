import { jest } from '@jest/globals';
import { createCatalogService } from './catalog.service.mjs';

describe('catalog.service', () => {
  it('fetches public streams with the app access token (FR-012)', async () => {
    const twitchClient = {
      getAppAccessToken: jest.fn().mockResolvedValue('app-tok'),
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
    const service = createCatalogService({ twitchClient });

    const streams = await service.getPublicStreams();

    expect(twitchClient.getAppAccessToken).toHaveBeenCalledTimes(1);
    expect(twitchClient.getStreams).toHaveBeenCalledWith('app-tok');
    expect(streams).toEqual([
      {
        userId: 'u1',
        login: 'shroud',
        title: 'Ranked',
        viewerCount: 100,
        thumbnailUrl: 'https://img/live.jpg',
      },
    ]);
  });

  it('fetches public categories with the app access token (FR-012)', async () => {
    const twitchClient = {
      getAppAccessToken: jest.fn().mockResolvedValue('app-tok'),
      getTopGames: jest.fn().mockResolvedValue([{ id: 'g1', name: 'Just Chatting' }]),
    };
    const service = createCatalogService({ twitchClient });

    const categories = await service.getPublicCategories();

    expect(twitchClient.getAppAccessToken).toHaveBeenCalledTimes(1);
    expect(twitchClient.getTopGames).toHaveBeenCalledWith('app-tok');
    expect(categories).toEqual([{ id: 'g1', name: 'Just Chatting' }]);
  });
});
