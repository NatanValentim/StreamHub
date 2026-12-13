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
    overlayActive: boolean | null = null,
  ) {
    const fixture = TestBed.createComponent(StreamOverlayComponent);
    fixture.componentRef.setInput('channel', channel);
    fixture.componentRef.setInput('role', role);
    fixture.componentRef.setInput('muted', muted);
    fixture.componentRef.setInput('overlayActive', overlayActive);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the left-aligned header with name, category and viewers (FR-002)', () => {
    const fixture = create(liveChannel);

    const title = fixture.nativeElement.querySelector('.stream-overlay-title');
    expect(title?.textContent).toBe('Shroud, Just Chatting - 500');
  });

  it('renders an em dash for unavailable category or viewers (FR-003)', () => {
    const fixture = create({ ...liveChannel, category: null, viewerCount: null });

    const title = fixture.nativeElement.querySelector('.stream-overlay-title');
    expect(title?.textContent).toBe('Shroud, — - —');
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

  it('shows the toggle-overlay and toggle-mute buttons on the main stream (FR-005)', () => {
    const fixture = create(liveChannel);

    const buttons = fixture.nativeElement.querySelectorAll('button');
    expect(buttons).toHaveLength(2);
  });

  it('shows "Tornar principal" only for secondary streams (FR-012)', () => {
    const main = create(liveChannel, 'main');
    expect(main.nativeElement.querySelectorAll('button')).toHaveLength(2);

    const secondary = create(liveChannel, 'secondary');
    const buttons = secondary.nativeElement.querySelectorAll('button');
    expect(buttons).toHaveLength(3);
    expect(buttons[2].getAttribute('aria-label')).toBe('Tornar principal');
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

  it('keeps the main unmuted and mutes secondaries by default (FR-019)', () => {
    create(liveChannel, 'main');
    create(liveChannel, 'secondary');

    expect(recordedEmbeds).toHaveLength(2);
    expect(recordedEmbeds[0].options.muted).toBe(false);
    expect(recordedEmbeds[1].options.muted).toBe(true);
    // Secondary requests 360p once ready.
    expect(players[1].setQuality).toHaveBeenCalledWith('360p');
  });

  it('renders an active click-blocking layer by default (FR-006/FR-007)', () => {
    const fixture = create(liveChannel);

    const layer = fixture.nativeElement.querySelector('.stream-overlay-layer');
    expect(layer).not.toBeNull();
    expect(layer.classList.contains('is-active')).toBe(true);
  });

  it('releases the click layer when overlayActive is false (FR-008)', () => {
    const fixture = create(liveChannel, 'main', null, false);

    const layer = fixture.nativeElement.querySelector('.stream-overlay-layer');
    expect(layer.classList.contains('is-active')).toBe(false);
  });

  it('covers only the video area, keeping the header outside the layer (FR-007)', () => {
    const fixture = create(liveChannel);

    const layer = fixture.nativeElement.querySelector('.stream-overlay-layer');
    const header = fixture.nativeElement.querySelector('.stream-overlay-header');

    expect(layer.parentElement?.classList.contains('stream-overlay-video')).toBe(true);
    expect(header?.querySelector('.stream-overlay-layer')).toBeNull();
  });

  it('emits toggleOverlay when the overlay button is clicked (FR-006)', () => {
    const fixture = create(liveChannel);
    const spy = jest.fn();
    const subscription = fixture.componentInstance.toggleOverlay.subscribe(spy);

    (fixture.nativeElement.querySelectorAll('button')[0] as HTMLButtonElement).click();

    expect(spy).toHaveBeenCalledTimes(1);
    subscription.unsubscribe();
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

    const button = fixture.nativeElement.querySelectorAll('button')[2] as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
