import { TestBed } from '@angular/core/testing';
import type { Channel } from '../../../domain/models/channel';
import { StreamOverlayComponent } from './stream-overlay.component';

const liveChannel: Channel = {
  login: 'shroud',
  displayName: 'Shroud',
  thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
  liveStatus: 'live',
  title: 'Ranked',
  viewerCount: 500,
  category: 'Just Chatting',
  chatAvailability: 'available',
};

const READY_EVENT = 'ready';

interface RecordedEmbed {
  containerId: string;
  options: {
    channel: string;
    width: string;
    height: string;
    layout: string;
    autoplay: boolean;
    muted: boolean;
    parent: string;
  };
}

interface FakePlayer {
  setMuted: jest.Mock;
  setQuality: jest.Mock;
  getMuted: jest.Mock;
}

/** Records `new Twitch.Embed` calls and exposes the player returned by `getPlayer()`. */
class FakeEmbed {
  player: FakePlayer;

  constructor(containerId: string, options: RecordedEmbed['options']) {
    recordedEmbeds.push({ containerId, options });
    this.player = { setMuted: jest.fn(), setQuality: jest.fn(), getMuted: jest.fn() };
    players.push(this.player);
  }

  getPlayer(): FakePlayer {
    return this.player;
  }

  addEventListener(event: string, callback: () => void): void {
    if (event === READY_EVENT) {
      callback();
    }
  }
}

let recordedEmbeds: RecordedEmbed[] = [];
let players: FakePlayer[] = [];

describe('StreamOverlayComponent', () => {
  beforeEach(() => {
    recordedEmbeds = [];
    players = [];
    (window as { Twitch?: unknown }).Twitch = {
      Embed: FakeEmbed,
      Player: { READY: READY_EVENT },
    };
    TestBed.configureTestingModule({ imports: [StreamOverlayComponent] });
  });

  afterEach(() => {
    delete (window as { Twitch?: unknown }).Twitch;
  });

  function create(
    channel: Channel,
    role: 'main' | 'secondary' = 'main',
    muted: boolean | null = null,
  ) {
    const fixture = TestBed.createComponent(StreamOverlayComponent);
    fixture.componentRef.setInput('channel', channel);
    fixture.componentRef.setInput('role', role);
    fixture.componentRef.setInput('muted', muted);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the left-aligned header "Nome - Espectadores" without the category (FR-002)', () => {
    const fixture = create(liveChannel);

    const title = fixture.nativeElement.querySelector('.stream-overlay-title');
    expect(title?.textContent).toBe('Shroud - 500');
  });

  it('renders an em dash for unavailable viewers (FR-003)', () => {
    const fixture = create({ ...liveChannel, viewerCount: null });

    const title = fixture.nativeElement.querySelector('.stream-overlay-title');
    expect(title?.textContent).toBe('Shroud - —');
  });

  it('mounts the Interactive Frame player with autoplay and the channel login (FR-001)', () => {
    create(liveChannel);

    expect(recordedEmbeds).toHaveLength(1);
    expect(recordedEmbeds[0].options.channel).toBe('shroud');
    expect(recordedEmbeds[0].options.layout).toBe('video');
    expect(recordedEmbeds[0].options.autoplay).toBe(true);
    expect(recordedEmbeds[0].options.width).toBe('100%');
    expect(recordedEmbeds[0].options.height).toBe('100%');
    expect(recordedEmbeds[0].options.parent).toBe('localhost');
  });

  it('applies mute and quality only after Twitch.Player.READY (FR-006/FR-007)', () => {
    const readyCallbacks: (() => void)[] = [];
    const setMuted = jest.fn();
    const setQuality = jest.fn();
    const getMuted = jest.fn();
    let recordedOptions: RecordedEmbed['options'] | undefined;

    class DeferredEmbed {
      player = { setMuted, setQuality, getMuted };
      constructor(_containerId: string, options: RecordedEmbed['options']) {
        recordedOptions = options;
      }
      getPlayer() {
        return this.player;
      }
      addEventListener(event: string, callback: () => void) {
        if (event === READY_EVENT) {
          readyCallbacks.push(callback);
        }
      }
    }
    (window as { Twitch?: unknown }).Twitch = {
      Embed: DeferredEmbed,
      Player: { READY: READY_EVENT },
    };

    create(liveChannel, 'secondary');

    expect(recordedOptions?.autoplay).toBe(true);
    // Mute/quality must not be applied before the player signals READY.
    expect(setMuted).not.toHaveBeenCalled();
    expect(setQuality).not.toHaveBeenCalled();

    readyCallbacks.forEach((callback) => callback());

    expect(setMuted).toHaveBeenCalledWith(true); // secondary muted by default
    expect(setQuality).toHaveBeenCalledWith('360p');
  });

  it('shows no sound control on the main stream (FR-001)', () => {
    const fixture = create(liveChannel);

    const buttons = fixture.nativeElement.querySelectorAll('button');
    expect(buttons).toHaveLength(0);
  });

  it('shows "Tornar principal" only for secondary streams (FR-012)', () => {
    const main = create(liveChannel, 'main');
    expect(main.nativeElement.querySelectorAll('button')).toHaveLength(0);

    const secondary = create(liveChannel, 'secondary');
    const buttons = secondary.nativeElement.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute('aria-label')).toBe('Tornar principal');
    expect(buttons[0].querySelector('mat-icon')?.textContent?.trim()).toBe('swap_horiz');
  });

  it('does not re-embed the player when header fields change (FR-004)', () => {
    const fixture = create(liveChannel);
    expect(recordedEmbeds).toHaveLength(1);

    fixture.componentRef.setInput('channel', {
      ...liveChannel,
      displayName: 'Gaules',
      category: 'Counter-Strike',
      viewerCount: 999999,
    });
    fixture.detectChanges();

    expect(recordedEmbeds).toHaveLength(1);
    expect(recordedEmbeds[0].options.channel).toBe('shroud');
  });

  it('re-embeds on login change and removes the previous iframe (FR-004/FR-014)', () => {
    const fixture = create(liveChannel);
    const container = fixture.nativeElement.querySelector('.stream-overlay-player') as HTMLElement;
    // Simula o iframe que o Twitch.Embed anterior injeta no container.
    const staleFrame = document.createElement('iframe');
    container.appendChild(staleFrame);

    expect(recordedEmbeds).toHaveLength(1);
    expect(container.contains(staleFrame)).toBe(true);

    fixture.componentRef.setInput('channel', {
      ...liveChannel,
      login: 'gaules',
      displayName: 'Gaules',
    });
    fixture.detectChanges();

    expect(recordedEmbeds).toHaveLength(2);
    expect(recordedEmbeds[1].options.channel).toBe('gaules');
    // O iframe antigo deve ter sido removido antes do novo embed.
    expect(container.contains(staleFrame)).toBe(false);
  });

  it('keeps the main unmuted and mutes secondaries by default (FR-019)', () => {
    create(liveChannel, 'main');
    create(liveChannel, 'secondary');

    expect(recordedEmbeds).toHaveLength(2);
    expect(recordedEmbeds[0].options.muted).toBe(false);
    expect(recordedEmbeds[1].options.muted).toBe(true);
    // Secondary requests 360p once ready.
    expect(players[1].setQuality).toHaveBeenCalledWith('360p');
  });

  it('applies a mute change via setMuted without re-embedding the player (FR-016)', () => {
    const fixture = create(liveChannel, 'main', false);
    expect(recordedEmbeds).toHaveLength(1);
    const player = players[0];

    fixture.componentRef.setInput('muted', true);
    fixture.detectChanges();

    expect(recordedEmbeds).toHaveLength(1);
    expect(player.setMuted).toHaveBeenLastCalledWith(true);
  });

  it('keeps 360p quality on a secondary even when unmuted (FR-019)', () => {
    create(liveChannel, 'secondary', false);

    expect(recordedEmbeds[0].options.muted).toBe(false);
    expect(players[0].setQuality).toHaveBeenCalledWith('360p');
  });

  it('disables "Tornar principal" when the main is offline (FR-013/edge case)', () => {
    const fixture = create(liveChannel, 'secondary');
    fixture.componentRef.setInput('makePrimaryDisabled', true);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelectorAll('button')[0] as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('emits focusHover/focusLeave on pointer enter/leave for a secondary (FR-010/FR-012)', () => {
    const fixture = create(liveChannel, 'secondary');
    const hover = jest.fn();
    const leave = jest.fn();
    const hoverSub = fixture.componentInstance.focusHover.subscribe(hover);
    const leaveSub = fixture.componentInstance.focusLeave.subscribe(leave);

    const host = fixture.nativeElement.querySelector('.stream-overlay') as HTMLElement;
    host.dispatchEvent(new MouseEvent('mouseenter'));
    host.dispatchEvent(new MouseEvent('mouseleave'));

    expect(hover).toHaveBeenCalledTimes(1);
    expect(leave).toHaveBeenCalledTimes(1);
    hoverSub.unsubscribe();
    leaveSub.unsubscribe();
  });

  it('does not emit focusHover/focusLeave for the main stream (FR-010)', () => {
    const fixture = create(liveChannel, 'main');
    const hover = jest.fn();
    const leave = jest.fn();
    const hoverSub = fixture.componentInstance.focusHover.subscribe(hover);
    const leaveSub = fixture.componentInstance.focusLeave.subscribe(leave);

    const host = fixture.nativeElement.querySelector('.stream-overlay') as HTMLElement;
    host.dispatchEvent(new MouseEvent('mouseenter'));
    host.dispatchEvent(new MouseEvent('mouseleave'));

    expect(hover).not.toHaveBeenCalled();
    expect(leave).not.toHaveBeenCalled();
    hoverSub.unsubscribe();
    leaveSub.unsubscribe();
  });
});
