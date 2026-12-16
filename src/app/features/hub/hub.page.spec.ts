import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AppError } from '../../core/errors/app-error';
import type { Channel } from '../../domain/models/channel';
import type { ChatState } from '../../domain/models/chat-state';
import type { TrayState } from '../../domain/models/tray-state';
import { HubPage } from './hub.page';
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

const offlineChannel: Channel = {
  login: 'ninja',
  displayName: 'Ninja',
  thumbnailUrl: null,
  liveStatus: 'offline',
  title: null,
  viewerCount: null,
  chatAvailability: 'unavailable',
};

describe('HubPage (US3 wiring)', () => {
  const load = jest.fn();
  const startAutoRefresh = jest.fn();
  const stopAutoRefresh = jest.fn();
  const refresh = jest.fn();
  const promote = jest.fn();
  const retryChat = jest.fn();
  const swapWithMain = jest.fn();
  const focusStream = jest.fn();
  const resetFocus = jest.fn();
  const mainChannel = signal<Channel | null>(liveChannel);
  const trayChannels = signal<Channel[]>([]);
  const trayState = signal<TrayState>('ready');
  const secondaryChannels = signal<Channel[]>([]);
  const displayedLiveChannels = signal<Channel[]>([]);
  const activeChatLogin = signal<string | null>(null);
  const chatStates = signal<Map<string, ChatState>>(new Map());
  const mainMuted = signal(false);
  const mutedLogins = signal<ReadonlySet<string>>(new Set());
  const mainIsLive = signal(true);

  function create() {
    TestBed.configureTestingModule({
      imports: [HubPage],
      providers: [
        {
          provide: HubStore,
          useValue: {
            mainChannel: mainChannel.asReadonly(),
            trayChannels: trayChannels.asReadonly(),
            trayState: trayState.asReadonly(),
            secondaryChannels: secondaryChannels.asReadonly(),
            displayedLiveChannels: displayedLiveChannels.asReadonly(),
            activeChatLogin: activeChatLogin.asReadonly(),
            chatStates: chatStates.asReadonly(),
            mainMuted: mainMuted.asReadonly(),
            mutedLogins: mutedLogins.asReadonly(),
            mainIsLive: mainIsLive.asReadonly(),
            load,
            startAutoRefresh,
            stopAutoRefresh,
            refresh,
            promote,
            retryChat,
            swapWithMain,
            focusStream,
            resetFocus,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(HubPage);
    fixture.detectChanges();

    return fixture;
  }

  function text(fixture: ReturnType<typeof create>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  beforeEach(() => {
    load.mockReset();
    startAutoRefresh.mockReset();
    stopAutoRefresh.mockReset();
    refresh.mockReset();
    promote.mockReset();
    retryChat.mockReset();
    swapWithMain.mockReset();
    focusStream.mockReset();
    resetFocus.mockReset();
    mainChannel.set(liveChannel);
    trayChannels.set([]);
    trayState.set('ready');
    secondaryChannels.set([]);
    displayedLiveChannels.set([]);
    activeChatLogin.set(null);
    chatStates.set(new Map());
    mainMuted.set(false);
    mutedLogins.set(new Set());
    mainIsLive.set(true);
  });

  it('loads the hub data and starts auto-refresh on init (T043/T051)', () => {
    create();

    expect(load).toHaveBeenCalledTimes(1);
    expect(startAutoRefresh).toHaveBeenCalledTimes(1);
  });

  it('stops auto-refresh on destroy (R9)', () => {
    const fixture = create();

    fixture.destroy();

    expect(stopAutoRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders the tray and the main stream without a second toolbar (FR-005/FR-011)', () => {
    const fixture = create();

    expect(text(fixture)).not.toContain('Canais seguidos');
    expect(fixture.nativeElement.querySelector('app-channel-tray')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-main-stream')).not.toBeNull();
  });

  it('shows tray guidance when the spectator follows no channels (FR-009/CE03)', () => {
    trayChannels.set([]);
    trayState.set('empty');
    const fixture = create();

    expect(text(fixture)).toContain('Siga canais na Twitch');
  });

  it('forwards the offline main channel to the player (FR-017/CE01)', () => {
    mainChannel.set({ ...liveChannel, liveStatus: 'offline' });
    const fixture = create();

    expect(text(fixture)).toContain('Canal offline');
    expect(fixture.nativeElement.querySelector('app-main-stream iframe')).toBeNull();
  });

  it('triggers a manual refresh when the tray asks to retry (FR-010)', () => {
    trayState.set('unavailable');
    const fixture = create();
    const button = fixture.nativeElement.querySelector(
      'app-channel-tray button',
    ) as HTMLButtonElement;

    button.click();

    expect(refresh).toHaveBeenCalledWith('manual');
  });

  it('promotes a live channel when its card is clicked (FR-014)', () => {
    trayChannels.set([liveChannel, offlineChannel]);
    trayState.set('ready');
    const fixture = create();

    const buttons = fixture.nativeElement.querySelectorAll('app-channel-card button');
    buttons[0].click();

    expect(promote).toHaveBeenCalledWith('shroud');
  });

  it('keeps offline cards disabled so they cannot be promoted (CE02/FR-013)', () => {
    trayChannels.set([offlineChannel]);
    trayState.set('ready');
    const fixture = create();

    const button = fixture.nativeElement.querySelector(
      'app-channel-card button',
    ) as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(promote).not.toHaveBeenCalled();
  });

  it('renders the secondary streams and the live chat columns (US5/US6 wiring)', () => {
    secondaryChannels.set([liveChannel]);
    const fixture = create();

    expect(fixture.nativeElement.querySelector('app-secondary-streams')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-live-chat')).not.toBeNull();
  });

  it('forwards the chat retry action with the login (FR-025/CE10)', () => {
    const loadError: AppError = {
      code: 'UPSTREAM_TIMEOUT',
      message: 'O serviço demorou para responder. Tente novamente.',
      severity: 'error',
      retriable: true,
      httpStatus: 504,
    };
    displayedLiveChannels.set([liveChannel]);
    activeChatLogin.set('shroud');
    chatStates.set(
      new Map([['shroud', { channelLogin: 'shroud', availability: 'unavailable', loadError }]]),
    );
    const fixture = create();

    const button = fixture.nativeElement.querySelector('app-live-chat button') as HTMLButtonElement;
    button.click();

    expect(retryChat).toHaveBeenCalledWith('shroud');
  });

  it('forwards secondary hover to the store focus rules (FR-010/FR-012)', () => {
    secondaryChannels.set([liveChannel]);
    mutedLogins.set(new Set(['shroud']));
    const fixture = create();

    const section = fixture.nativeElement.querySelector(
      'app-secondary-streams .stream-overlay',
    ) as HTMLElement;
    section.dispatchEvent(new MouseEvent('mouseenter'));
    section.dispatchEvent(new MouseEvent('mouseleave'));

    expect(focusStream).toHaveBeenCalledWith('shroud');
    expect(resetFocus).toHaveBeenCalled();
  });
});
