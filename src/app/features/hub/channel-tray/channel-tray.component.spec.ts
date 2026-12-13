import { TestBed } from '@angular/core/testing';
import type { Channel } from '../../../domain/models/channel';
import type { TrayState } from '../../../domain/models/tray-state';
import { ChannelTrayComponent } from './channel-tray.component';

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

/** Builds a channel fixture with a unique login and an optional live status. */
function makeChannel(login: string, live = true): Channel {
  return {
    login,
    displayName: login,
    thumbnailUrl: live
      ? `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-{width}x{height}.jpg`
      : null,
    liveStatus: live ? 'live' : 'offline',
    title: null,
    viewerCount: null,
    chatAvailability: live ? 'available' : 'unavailable',
  };
}

describe('ChannelTrayComponent', () => {
  function create(channels: Channel[], state: TrayState) {
    TestBed.configureTestingModule({ imports: [ChannelTrayComponent] });
    const fixture = TestBed.createComponent(ChannelTrayComponent);
    fixture.componentRef.setInput('channels', channels);
    fixture.componentRef.setInput('state', state);
    fixture.detectChanges();
    return fixture;
  }

  function text(fixture: ReturnType<typeof create>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('renders one card per tray channel via @for (FR-005)', () => {
    const fixture = create([liveChannel, offlineChannel], 'ready');

    expect(fixture.nativeElement.querySelectorAll('app-channel-card')).toHaveLength(2);
  });

  it('shows guidance via @empty when there are no channels (FR-009/CE03)', () => {
    const fixture = create([], 'empty');

    expect(fixture.nativeElement.querySelectorAll('app-channel-card')).toHaveLength(0);
    expect(text(fixture)).toContain('Siga canais na Twitch');
  });

  it('renders a loading skeleton while loading (FR-010/CE06)', () => {
    const fixture = create([], 'loading');

    expect(fixture.nativeElement.querySelector('.tray-loading')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('app-channel-card')).toHaveLength(0);
  });

  it('renders the unavailable band with a retry action (FR-010/CE06)', () => {
    const fixture = create([], 'unavailable');

    expect(text(fixture)).toContain('Canais indisponíveis no momento');
    expect(text(fixture)).toContain('Tentar novamente');
  });

  it('emits promote with the login when a live card is selected (FR-014)', () => {
    const fixture = create([liveChannel, offlineChannel], 'ready');
    const onPromote = jest.fn();
    fixture.componentInstance.promote.subscribe(onPromote);

    const buttons = fixture.nativeElement.querySelectorAll('app-channel-card button');
    buttons[0].click();

    expect(onPromote).toHaveBeenCalledWith('shroud');
  });

  it('emits retry when the retry action is clicked (FR-010)', () => {
    const fixture = create([], 'unavailable');
    const onRetry = jest.fn();
    fixture.componentInstance.retry.subscribe(onRetry);

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows at most 8 cards and pagination controls when there are more than 8 channels (FR-007/FR-008)', () => {
    const channels = Array.from({ length: 10 }, (_, i) => makeChannel(`ch-${i}`));
    const fixture = create(channels, 'ready');

    expect(fixture.nativeElement.querySelectorAll('app-channel-card')).toHaveLength(8);
    expect(text(fixture)).toContain('Anterior');
    expect(text(fixture)).toContain('Próximo');
  });

  it('hides pagination controls when there are 8 or fewer channels (FR-008)', () => {
    const channels = Array.from({ length: 8 }, (_, i) => makeChannel(`ch-${i}`));
    const fixture = create(channels, 'ready');

    expect(fixture.nativeElement.querySelectorAll('app-channel-card')).toHaveLength(8);
    expect(fixture.nativeElement.querySelectorAll('.tray-page-btn')).toHaveLength(0);
  });

  it('disables "Anterior" on the first page and "Próximo" on the last page (FR-009)', () => {
    const channels = Array.from({ length: 10 }, (_, i) => makeChannel(`ch-${i}`));
    const fixture = create(channels, 'ready');

    const firstPage = fixture.nativeElement.querySelectorAll('.tray-page-btn');
    expect(firstPage[0].disabled).toBe(true);
    expect(firstPage[1].disabled).toBe(false);

    firstPage[1].click();
    fixture.detectChanges();

    const lastPage = fixture.nativeElement.querySelectorAll('.tray-page-btn');
    expect(lastPage[0].disabled).toBe(false);
    expect(lastPage[1].disabled).toBe(true);
  });

  it('clamps the page when the list shrinks below the current page', () => {
    const many = Array.from({ length: 10 }, (_, i) => makeChannel(`ch-${i}`));
    const few = Array.from({ length: 8 }, (_, i) => makeChannel(`ch-${i}`));
    const fixture = create(many, 'ready');

    const next = fixture.nativeElement.querySelectorAll('.tray-page-btn')[1] as HTMLButtonElement;
    next.click();
    fixture.detectChanges();

    fixture.componentRef.setInput('channels', few);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-channel-card')).toHaveLength(8);
    expect(fixture.nativeElement.querySelectorAll('.tray-page-btn')).toHaveLength(0);
  });
});
