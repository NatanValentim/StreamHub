import { jest } from '@jest/globals';
import { createChatService } from './chat.service.mjs';

describe('chat.service', () => {
  it('returns available when chat settings are present (FR-011)', async () => {
    const twitchClient = {
      getUsersByLogin: jest.fn().mockResolvedValue([{ id: 'u1', login: 'shroud' }]),
      getChatSettings: jest.fn().mockResolvedValue({ broadcaster_id: 'u1' }),
    };
    const service = createChatService({ twitchClient });

    expect(await service.getChatInfo({ twitchAccessToken: 'tok' }, 'shroud')).toEqual({
      login: 'shroud',
      availability: 'available',
    });
  });

  it('returns disabled when chat settings are null (FR-011)', async () => {
    const twitchClient = {
      getUsersByLogin: jest.fn().mockResolvedValue([{ id: 'u1', login: 'shroud' }]),
      getChatSettings: jest.fn().mockResolvedValue(null),
    };
    const service = createChatService({ twitchClient });

    expect(await service.getChatInfo({ twitchAccessToken: 'tok' }, 'shroud')).toEqual({
      login: 'shroud',
      availability: 'disabled',
    });
  });

  it('returns disabled on a 400/404 from chat settings', async () => {
    const twitchClient = {
      getUsersByLogin: jest.fn().mockResolvedValue([{ id: 'u1', login: 'shroud' }]),
      getChatSettings: jest.fn().mockRejectedValue({ status: 404 }),
    };
    const service = createChatService({ twitchClient });

    expect(await service.getChatInfo({ twitchAccessToken: 'tok' }, 'shroud')).toEqual({
      login: 'shroud',
      availability: 'disabled',
    });
  });

  it('returns unavailable on a network failure', async () => {
    const twitchClient = {
      getUsersByLogin: jest.fn().mockResolvedValue([{ id: 'u1', login: 'shroud' }]),
      getChatSettings: jest.fn().mockRejectedValue({ status: 504 }),
    };
    const service = createChatService({ twitchClient });

    expect(await service.getChatInfo({ twitchAccessToken: 'tok' }, 'shroud')).toEqual({
      login: 'shroud',
      availability: 'unavailable',
    });
  });
});
