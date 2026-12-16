import { TestBed } from '@angular/core/testing';
import type { AppError } from '../../../core/errors/app-error';
import type { Channel } from '../../../domain/models/channel';
import type { ChatState } from '../../../domain/models/chat-state';
import { LiveChatComponent } from './live-chat.component';

const liveChannel: Channel = {
  login: 'shroud',
  displayName: 'shroud',
  thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
  liveStatus: 'live',
  title: 'Ranked',
  viewerCount: 12345,
  chatAvailability: 'available',
};

const otherLiveChannel: Channel = {
  login: 'gaules',
  displayName: 'Gaules',
  thumbnailUrl: 'https://static-cdn.test/gaules.jpg',
  liveStatus: 'live',
  title: 'CS2 — Major',
  viewerCount: 54321,
  chatAvailability: 'available',
};

const loadError: AppError = {
  code: 'UPSTREAM_TIMEOUT',
  message: 'Não foi possível carregar o chat. Tente novamente.',
  severity: 'error',
  retriable: true,
  httpStatus: 504,
};

function availableState(login: string): ChatState {
  return { channelLogin: login, availability: 'available', loadError: null };
}

describe('LiveChatComponent', () => {
  function create(
    channels: Channel[],
    activeLogin: string | null,
    chatStates: Map<string, ChatState> = new Map<string, ChatState>(),
  ) {
    TestBed.configureTestingModule({ imports: [LiveChatComponent] });
    const fixture = TestBed.createComponent(LiveChatComponent);
    fixture.componentRef.setInput('channels', channels);
    fixture.componentRef.setInput('activeLogin', activeLogin);
    fixture.componentRef.setInput('chatStates', chatStates);
    fixture.detectChanges();
    return fixture;
  }

  function text(fixture: ReturnType<typeof create>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('renders an iframe per available channel (FR-008)', () => {
    const channels = [liveChannel, otherLiveChannel];
    const states = new Map<string, ChatState>([
      ['shroud', availableState('shroud')],
      ['gaules', availableState('gaules')],
    ]);
    const fixture = create(channels, 'shroud', states);

    const iframes = fixture.nativeElement.querySelectorAll('iframe');
    expect(iframes).toHaveLength(2);
    expect(iframes[0].getAttribute('src')).toContain('twitch.tv');
    expect(iframes[0].getAttribute('src')).toContain('shroud');
    expect(iframes[1].getAttribute('src')).toContain('gaules');
  });

  it('shows only the active chat and keeps the others hidden (FR-009)', () => {
    const channels = [liveChannel, otherLiveChannel];
    const states = new Map<string, ChatState>([
      ['shroud', availableState('shroud')],
      ['gaules', availableState('gaules')],
    ]);
    const fixture = create(channels, 'shroud', states);

    const iframes = Array.from(fixture.nativeElement.querySelectorAll('iframe'));
    const active = iframes.find((frame) => frame.getAttribute('data-login') === 'shroud')!;
    const inactive = iframes.find((frame) => frame.getAttribute('data-login') === 'gaules')!;
    expect(active.classList.contains('is-hidden')).toBe(false);
    expect(inactive.classList.contains('is-hidden')).toBe(true);
  });

  it('switches the visible chat when activeLogin changes (FR-009/FR-012)', () => {
    const channels = [liveChannel, otherLiveChannel];
    const states = new Map<string, ChatState>([
      ['shroud', availableState('shroud')],
      ['gaules', availableState('gaules')],
    ]);
    const fixture = create(channels, 'shroud', states);

    fixture.componentRef.setInput('activeLogin', 'gaules');
    fixture.detectChanges();

    const iframes = Array.from(fixture.nativeElement.querySelectorAll('iframe'));
    const shroud = iframes.find((frame) => frame.getAttribute('data-login') === 'shroud')!;
    const gaules = iframes.find((frame) => frame.getAttribute('data-login') === 'gaules')!;
    expect(shroud.classList.contains('is-hidden')).toBe(true);
    expect(gaules.classList.contains('is-hidden')).toBe(false);
  });

  it('focuses the active chat iframe (FR-011/FR-013)', async () => {
    const focusSpy = jest.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => undefined);
    try {
      const channels = [liveChannel, otherLiveChannel];
      const states = new Map<string, ChatState>([
        ['shroud', availableState('shroud')],
        ['gaules', availableState('gaules')],
      ]);
      const fixture = create(channels, 'shroud', states);
      await fixture.whenStable();

      const iframes = Array.from(fixture.nativeElement.querySelectorAll('iframe'));
      const active = iframes.find((frame) => frame.getAttribute('data-login') === 'shroud')!;
      expect(focusSpy).toHaveBeenCalled();
      expect(focusSpy.mock.instances[0]).toBe(active);
    } finally {
      focusSpy.mockRestore();
    }
  });

  it('renders the empty state when the active chat is disabled (FR-024/CE09)', () => {
    const states = new Map<string, ChatState>([
      ['shroud', { channelLogin: 'shroud', availability: 'disabled', loadError: null }],
    ]);
    const fixture = create([liveChannel], 'shroud', states);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Chat indisponível');
    expect(text(fixture)).toContain('desativado');
  });

  it('renders the empty state when the active chat is unavailable (FR-024/CE09)', () => {
    const states = new Map<string, ChatState>([
      ['shroud', { channelLogin: 'shroud', availability: 'unavailable', loadError: null }],
    ]);
    const fixture = create([liveChannel], 'shroud', states);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Chat indisponível');
  });

  it('renders the error state with a retry action and emits the login (FR-025/CE10)', () => {
    const states = new Map<string, ChatState>([
      ['shroud', { channelLogin: 'shroud', availability: 'unavailable', loadError }],
    ]);
    const fixture = create([liveChannel], 'shroud', states);
    const onRetry = jest.fn();
    fixture.componentInstance.retry.subscribe(onRetry);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Tentar novamente');

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();

    expect(onRetry).toHaveBeenCalledWith('shroud');
  });

  it('renders guidance when there are no channels', () => {
    const fixture = create([], null);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Selecione uma transmissão');
  });
});
