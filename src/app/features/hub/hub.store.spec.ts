import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ChatClient } from '../../data/chat.client';
import { FollowingClient } from '../../data/following.client';
import { REFRESH_INTERVAL_MS } from '../../core/config/app-config';
import type { AppError } from '../../core/errors/app-error';
import { NotificationService } from '../../core/http/notification.service';
import type { Channel } from '../../domain/models/channel';
import { HubStore } from './hub.store';

const liveChannel: Channel = {
  login: 'shroud',
  displayName: 'shroud',
  thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
  liveStatus: 'live',
  title: 'Ranked',
  viewerCount: 12345,
  chatAvailability: 'available',
};

const secondLiveChannel: Channel = {
  login: 'gaules',
  displayName: 'Gaules',
  thumbnailUrl: 'https://static-cdn.test/gaules.jpg',
  liveStatus: 'live',
  title: 'CS2 — Major',
  viewerCount: 54321,
  chatAvailability: 'available',
};

const thirdLiveChannel: Channel = {
  login: 'alanzoka',
  displayName: 'Alanzoka',
  thumbnailUrl: 'https://static-cdn.test/alanzoka.jpg',
  liveStatus: 'live',
  title: 'GTA RP',
  viewerCount: 22222,
  chatAvailability: 'available',
};

const offlineChannel: Channel = {
  login: 'ninja',
  displayName: 'Ninja',
  thumbnailUrl: null,
  liveStatus: 'offline',
  title: null,
  viewerCount: null,
  chatAvailability: 'unavailable',
};

const offlineMainChannel: Channel = { ...liveChannel, liveStatus: 'offline' };

const shroudWentOffline: Channel = {
  ...liveChannel,
  liveStatus: 'offline',
  thumbnailUrl: 'https://static-cdn.test/shroud-offline.jpg',
};

const rateLimitedError: AppError = {
  code: 'RATE_LIMITED',
  message: 'Muitas solicitações em pouco tempo. Aguarde um instante e tente novamente.',
  severity: 'warning',
  retriable: true,
  httpStatus: 429,
};

const chatLoadError: AppError = {
  code: 'UPSTREAM_TIMEOUT',
  message: 'O serviço demorou para responder. Tente novamente.',
  severity: 'warning',
  retriable: true,
  httpStatus: 504,
};

describe('HubStore', () => {
  const followingClient = { getFollowing: jest.fn() };
  const chatClient = { getChatInfo: jest.fn() };
  const notifications = { notify: jest.fn() };
  const REFRESH_INTERVAL = 1000;

  function injectStore(): HubStore {
    TestBed.configureTestingModule({
      providers: [
        { provide: FollowingClient, useValue: followingClient },
        { provide: ChatClient, useValue: chatClient },
        { provide: NotificationService, useValue: notifications },
        { provide: REFRESH_INTERVAL_MS, useValue: REFRESH_INTERVAL },
      ],
    });

    return TestBed.inject(HubStore);
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    followingClient.getFollowing.mockReset();
    chatClient.getChatInfo.mockReset();
    chatClient.getChatInfo.mockReturnValue(of('available'));
    notifications.notify.mockReset();
  });

  it('starts idle with no channels and no main stream (R3)', () => {
    const store = injectStore();

    expect(store.channels()).toEqual([]);
    expect(store.trayChannels()).toEqual([]);
    expect(store.mainChannel()).toBeNull();
    expect(store.hasChannels()).toBe(false);
    expect(store.trayState()).toBe('idle');
    expect(store.lastError()).toBeNull();
    expect(store.requestSeq()).toBe(0);
    expect(store.lockedMainLogin()).toBeNull();
    expect(store.activeStreamLogin()).toBeNull();
  });

  describe('load()', () => {
    it('auto-selects the first live channel as the single main (FR-004/FR-012/FR-013)', async () => {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, offlineChannel]),
      );
      const store = injectStore();

      await store.load();

      expect(store.channels()).toEqual([liveChannel, secondLiveChannel, offlineChannel]);
      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.mainChannel()).toEqual(liveChannel);
      expect(store.hasChannels()).toBe(true);
      expect(store.trayState()).toBe('ready');
    });

    it('sets the empty tray state when the spectator follows no channels (FR-009/CE03)', async () => {
      followingClient.getFollowing.mockReturnValue(of([]));
      const store = injectStore();

      await store.load();

      expect(store.channels()).toEqual([]);
      expect(store.mainChannel()).toBeNull();
      expect(store.hasChannels()).toBe(false);
      expect(store.trayState()).toBe('empty');
    });

    it('marks the tray unavailable on failure (FR-010/CE06)', async () => {
      followingClient.getFollowing.mockReturnValue(throwError(() => rateLimitedError));
      const store = injectStore();

      await store.load();

      expect(store.trayState()).toBe('unavailable');
      expect(store.lastError()).toEqual(rateLimitedError);
    });
  });

  describe('trayChannels computed (FR-005)', () => {
    it('excludes the main channel from the tray', async () => {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, offlineChannel]),
      );
      const store = injectStore();
      await store.load();

      expect(store.trayChannels().map((c) => c.login)).toEqual(['gaules', 'ninja']);
    });

    it('orders live channels before offline, preserving relative order (FR-006)', async () => {
      const offlineA: Channel = { ...offlineChannel, login: 'offline-a', displayName: 'Offline A' };
      const offlineB: Channel = { ...offlineChannel, login: 'offline-b', displayName: 'Offline B' };
      followingClient.getFollowing.mockReturnValue(
        of([offlineA, liveChannel, offlineB, secondLiveChannel]),
      );
      const store = injectStore();
      await store.load(); // main = liveChannel (first live)

      expect(store.trayChannels().map((c) => c.login)).toEqual([
        'gaules',
        'offline-a',
        'offline-b',
      ]);
    });
  });

  describe('promote() (FR-012/FR-013/FR-015/FR-016)', () => {
    async function loadedStore(
      channels: Channel[] = [liveChannel, secondLiveChannel, offlineChannel],
    ) {
      followingClient.getFollowing.mockReturnValue(of(channels));
      const store = injectStore();
      await store.load();
      return store;
    }

    it('does not promote an offline channel (FR-013)', async () => {
      const store = await loadedStore();

      store.promote('ninja');

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.requestSeq()).toBe(0);
    });

    it('does not promote an unknown channel (FR-013)', async () => {
      const store = await loadedStore();

      store.promote('unknown-login');

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.requestSeq()).toBe(0);
    });

    it('is a no-op when promoting the current main (FR-012)', async () => {
      const store = await loadedStore();

      store.promote('shroud');

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.requestSeq()).toBe(0);
    });

    it('promotes a live channel and returns the previous main to the tray (FR-012/FR-015)', async () => {
      const store = await loadedStore(); // main = shroud, tray = [gaules, ninja]

      store.promote('gaules');

      expect(store.mainChannelLogin()).toBe('gaules');
      expect(store.mainChannel()).toEqual(secondLiveChannel);
      expect(store.trayChannels().map((c) => c.login)).toEqual(['shroud', 'ninja']);
    });

    it('applies only the latest of rapid successive promotions (FR-016/CE08)', async () => {
      const store = await loadedStore(); // main = shroud

      store.promote('gaules');
      store.promote('shroud');
      store.promote('gaules');

      expect(store.mainChannelLogin()).toBe('gaules');
      expect(store.requestSeq()).toBe(3);
      // No inconsistent state: single main, previous returns to the tray.
      expect(store.trayChannels().map((c) => c.login)).toEqual(['shroud', 'ninja']);
    });

    it('releases the offline hold when a live channel is promoted (FR-017)', async () => {
      const store = await loadedStore();
      store.onChannelWentOffline(); // shroud offline + held

      store.promote('gaules');

      expect(store.mainChannelLogin()).toBe('gaules');
      expect(store.lockedMainLogin()).toBeNull();
    });

    it('resets the focus to the promoted main and syncs its chat (FR-022/FR-024)', async () => {
      const store = await loadedStore([liveChannel, secondLiveChannel, thirdLiveChannel]);
      store.focusStream('gaules');

      store.promote('alanzoka');

      expect(store.activeStreamLogin()).toBeNull();
      expect(store.activeChatLogin()).toBe('alanzoka');
    });
  });

  describe('refresh() (FR-007/FR-010)', () => {
    it('reconciles live status and thumbnails on an interval tick (FR-007)', async () => {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, offlineChannel]),
      );
      const store = injectStore();
      await store.load();

      followingClient.getFollowing.mockReturnValue(
        of([shroudWentOffline, secondLiveChannel, offlineChannel]),
      );
      await store.refresh('interval');

      const shroud = store.channels().find((channel) => channel.login === 'shroud');
      expect(shroud?.liveStatus).toBe('offline');
      expect(shroud?.thumbnailUrl).toBe('https://static-cdn.test/shroud-offline.jpg');
      expect(store.mainChannel()?.liveStatus).toBe('offline');
      expect(store.lockedMainLogin()).toBe('shroud');
      expect(store.trayState()).toBe('ready');
    });

    it('releases the offline hold when the main returns live (FR-017/CE01)', async () => {
      followingClient.getFollowing.mockReturnValue(of([liveChannel, secondLiveChannel]));
      const store = injectStore();
      await store.load();
      store.onChannelWentOffline();

      followingClient.getFollowing.mockReturnValue(of([liveChannel, secondLiveChannel]));
      await store.refresh('interval');

      expect(store.mainChannel()?.liveStatus).toBe('live');
      expect(store.lockedMainLogin()).toBeNull();
    });

    it('marks the tray unavailable and notifies on an exhausted retriable failure (FR-010/CE06)', async () => {
      followingClient.getFollowing.mockReturnValue(throwError(() => rateLimitedError));
      const store = injectStore();

      await store.refresh('interval');

      expect(store.trayState()).toBe('unavailable');
      expect(store.lastError()).toEqual(rateLimitedError);
      expect(notifications.notify).toHaveBeenCalledWith(rateLimitedError);
    });

    it('does not re-notify non-retriable failures (already handled by the interceptor)', async () => {
      const forbidden: AppError = {
        code: 'FORBIDDEN',
        message: 'Você não tem permissão para acessar este recurso.',
        severity: 'error',
        retriable: false,
        httpStatus: 403,
      };
      followingClient.getFollowing.mockReturnValue(throwError(() => forbidden));
      const store = injectStore();

      await store.refresh('interval');

      expect(store.trayState()).toBe('unavailable');
      expect(notifications.notify).not.toHaveBeenCalled();
    });
  });

  describe('startAutoRefresh() (R9/FR-007)', () => {
    beforeEach(() => {
      followingClient.getFollowing.mockReturnValue(of([liveChannel]));
    });

    it('refreshes on the interval and stops on stopAutoRefresh', async () => {
      jest.useFakeTimers();
      try {
        const store = injectStore();

        store.startAutoRefresh();
        expect(followingClient.getFollowing).not.toHaveBeenCalled();

        await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL);
        expect(followingClient.getFollowing).toHaveBeenCalledTimes(1);

        await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL);
        expect(followingClient.getFollowing).toHaveBeenCalledTimes(2);

        store.stopAutoRefresh();
        await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL);
        expect(followingClient.getFollowing).toHaveBeenCalledTimes(2);
      } finally {
        jest.useRealTimers();
      }
    });

    it('is idempotent when started twice', async () => {
      jest.useFakeTimers();
      try {
        const store = injectStore();

        store.startAutoRefresh();
        store.startAutoRefresh();
        await jest.advanceTimersByTimeAsync(REFRESH_INTERVAL);

        expect(followingClient.getFollowing).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('onChannelWentOffline() (FR-017/CE01)', () => {
    it('marks the main offline and holds its slot', async () => {
      followingClient.getFollowing.mockReturnValue(of([liveChannel, secondLiveChannel]));
      const store = injectStore();
      await store.load();

      store.onChannelWentOffline();

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.mainChannel()?.liveStatus).toBe('offline');
      expect(store.lockedMainLogin()).toBe('shroud');
    });

    it('keeps the offline main from being re-promoted until it returns live (FR-017/CE01)', async () => {
      followingClient.getFollowing.mockReturnValue(of([liveChannel, secondLiveChannel]));
      const store = injectStore();
      await store.load();
      store.onChannelWentOffline();

      followingClient.getFollowing.mockReturnValue(of([offlineMainChannel, secondLiveChannel]));
      await store.load();

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.mainChannel()?.liveStatus).toBe('offline');
      expect(store.lockedMainLogin()).toBe('shroud');

      followingClient.getFollowing.mockReturnValue(of([liveChannel, secondLiveChannel]));
      await store.load();

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.mainChannel()?.liveStatus).toBe('live');
      expect(store.lockedMainLogin()).toBeNull();
    });

    it('is a no-op without a main channel', () => {
      const store = injectStore();

      store.onChannelWentOffline();

      expect(store.mainChannel()).toBeNull();
      expect(store.lockedMainLogin()).toBeNull();
    });
  });

  describe('assignSecondaries() (FR-018)', () => {
    it('picks up to two live channels, excluding the main', async () => {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, thirdLiveChannel, offlineChannel]),
      );
      const store = injectStore();
      await store.load(); // main = shroud (first live)

      expect(store.secondaryLogins()).toEqual(['gaules', 'alanzoka']);
      expect(store.secondaryChannels().map((c) => c.login)).toEqual(['gaules', 'alanzoka']);
    });

    it('never includes the main nor offline channels (FR-018)', async () => {
      followingClient.getFollowing.mockReturnValue(of([liveChannel, offlineChannel]));
      const store = injectStore();
      await store.load(); // main = shroud; only offline ninja remains

      expect(store.secondaryChannels()).toEqual([]);
    });

    it('removes a promoted channel from the secondaries (FR-014/FR-018)', async () => {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, thirdLiveChannel]),
      );
      const store = injectStore();
      await store.load(); // main = shroud; secondaries = [gaules, alanzoka]

      store.promote('gaules');

      expect(store.mainChannelLogin()).toBe('gaules');
      expect(store.secondaryChannels().map((c) => c.login)).toEqual(['shroud', 'alanzoka']);
    });
  });

  describe('chat per stream (FR-008/FR-009/FR-024)', () => {
    async function loadedStore() {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, thirdLiveChannel]),
      );
      const store = injectStore();
      await store.load();
      return store;
    }

    it('syncs one chat panel per displayed live stream (FR-008)', async () => {
      const store = await loadedStore();

      expect(store.displayedLiveChannels().map((c) => c.login)).toEqual([
        'shroud',
        'gaules',
        'alanzoka',
      ]);
      expect(store.chatStates().size).toBe(3);
      expect(store.chatStates().get('shroud')?.availability).toBe('available');
      expect(store.chatStates().get('gaules')?.availability).toBe('available');
      expect(store.chatStates().get('alanzoka')?.availability).toBe('available');
      expect(store.activeChatLogin()).toBe('shroud');
    });

    it('follows the focused stream via activeChatLogin (FR-009/FR-012)', async () => {
      const store = await loadedStore();

      store.focusStream('gaules');
      expect(store.activeChatLogin()).toBe('gaules');

      store.resetFocus();
      expect(store.activeChatLogin()).toBe('shroud');
    });

    it('surfaces a per-stream load error and retries only that stream (FR-025/CE10)', async () => {
      chatClient.getChatInfo.mockImplementation((login: string) =>
        login === 'gaules' ? throwError(() => chatLoadError) : of('available'),
      );
      const store = await loadedStore();

      expect(store.chatStates().get('gaules')?.loadError).toEqual(chatLoadError);
      expect(store.chatStates().get('gaules')?.availability).toBe('unavailable');
      expect(store.chatStates().get('shroud')?.loadError).toBeNull();

      chatClient.getChatInfo.mockReturnValue(of('available'));
      store.retryChat('gaules');

      expect(store.chatStates().get('gaules')?.loadError).toBeNull();
      expect(store.chatStates().get('gaules')?.availability).toBe('available');
    });

    it('clears the chat map when there is no live stream (FR-024)', async () => {
      followingClient.getFollowing.mockReturnValue(of([]));
      const store = injectStore();
      await store.load();

      expect(store.displayedLiveChannels()).toEqual([]);
      expect(store.chatStates().size).toBe(0);
      expect(store.activeChatLogin()).toBeNull();
    });
  });

  describe('mute by focus (FR-010/FR-011/FR-012/FR-018/FR-019)', () => {
    async function loadedStore() {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, thirdLiveChannel]),
      );
      const store = injectStore();
      await store.load(); // main = shroud, secondaries = [gaules, alanzoka]
      return store;
    }

    it('defaults to an unmuted main and muted secondaries (FR-010)', async () => {
      const store = await loadedStore();

      expect(store.effectiveMuted('shroud')).toBe(false);
      expect(store.effectiveMuted('gaules')).toBe(true);
      expect(store.effectiveMuted('alanzoka')).toBe(true);
      expect(store.mainMuted()).toBe(false);
    });

    it('moves the focus to a hovered secondary and back (focusStream/resetFocus)', async () => {
      const store = await loadedStore();

      store.focusStream('gaules');
      expect(store.activeStreamLogin()).toBe('gaules');
      expect(store.activeLogin()).toBe('gaules');
      expect(store.effectiveMuted('gaules')).toBe(false); // focused → unmuted
      expect(store.effectiveMuted('shroud')).toBe(true); // not focused → muted
      expect(store.effectiveMuted('alanzoka')).toBe(true);

      store.resetFocus();
      expect(store.activeStreamLogin()).toBeNull();
      expect(store.activeLogin()).toBe('shroud');
      expect(store.effectiveMuted('shroud')).toBe(false);
      expect(store.effectiveMuted('gaules')).toBe(true);
    });

    it('ignores focus on the main or an unknown login (FR-010)', async () => {
      const store = await loadedStore();

      store.focusStream('shroud');
      expect(store.activeStreamLogin()).toBeNull();

      store.focusStream('unknown');
      expect(store.activeStreamLogin()).toBeNull();
    });

    it('exposes mutedLogins as the focused-stream complement (US2/FR-004)', async () => {
      const store = await loadedStore();

      // Default: main unmuted, both secondaries muted.
      expect(store.mutedLogins()).toEqual(new Set(['gaules', 'alanzoka']));

      store.focusStream('gaules');
      expect(store.mutedLogins()).toEqual(new Set(['shroud', 'alanzoka']));

      store.resetFocus();
      expect(store.mutedLogins()).toEqual(new Set(['gaules', 'alanzoka']));
    });

    it('exposes the main mute state via mainMuted (FR-011)', async () => {
      const store = await loadedStore();
      expect(store.mainMuted()).toBe(false);

      store.focusStream('gaules');
      expect(store.mainMuted()).toBe(true);

      store.resetFocus();
      expect(store.mainMuted()).toBe(false);
    });
  });

  describe('swapWithMain (FR-012/FR-013/FR-014/FR-015/FR-023/FR-024)', () => {
    async function loadedStore() {
      followingClient.getFollowing.mockReturnValue(
        of([liveChannel, secondLiveChannel, thirdLiveChannel]),
      );
      const store = injectStore();
      await store.load(); // main = shroud, secondaries = [gaules, alanzoka]
      return store;
    }

    it('swaps the chosen secondary with the main (FR-013)', async () => {
      const store = await loadedStore();

      store.swapWithMain('gaules');

      expect(store.mainChannelLogin()).toBe('gaules');
      expect(store.secondaryLogins()).toEqual(['shroud', 'alanzoka']);
    });

    it('preserves the other secondary in place (FR-014/FR-023)', async () => {
      const store = await loadedStore();

      store.swapWithMain('gaules');

      // alanzoka keeps its login and relative position.
      expect(store.secondaryLogins()).toEqual(['shroud', 'alanzoka']);
      expect(store.secondaryLogins()[1]).toBe('alanzoka');
    });

    it('resets the focus and points the chat at the new main (FR-022/FR-024)', async () => {
      const store = await loadedStore();
      store.focusStream('alanzoka');
      expect(store.activeStreamLogin()).toBe('alanzoka');

      store.swapWithMain('gaules');

      expect(store.activeStreamLogin()).toBeNull();
      expect(store.activeChatLogin()).toBe('gaules');
      expect(store.chatStates().get('gaules')?.channelLogin).toBe('gaules');
    });

    it('is a no-op while the main is offline (FR-013/edge case)', async () => {
      const store = await loadedStore();
      store.onChannelWentOffline(); // shroud offline + held

      store.swapWithMain('gaules');

      expect(store.mainChannelLogin()).toBe('shroud');
      expect(store.secondaryLogins()).toEqual(['gaules', 'alanzoka']);
    });
  });
});
