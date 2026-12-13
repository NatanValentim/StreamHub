import { TestBed } from '@angular/core/testing';
import type { Channel } from '../../../domain/models/channel';
import { MainStreamComponent } from './main-stream.component';

const liveChannel: Channel = {
  login: 'shroud',
  displayName: 'shroud',
  thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
  liveStatus: 'live',
  title: 'Ranked',
  viewerCount: 12345,
  chatAvailability: 'available',
};

const offlineChannel: Channel = { ...liveChannel, liveStatus: 'offline' };

describe('MainStreamComponent', () => {
  function create(channel: Channel | null, offline = false) {
    TestBed.configureTestingModule({ imports: [MainStreamComponent] });
    const fixture = TestBed.createComponent(MainStreamComponent);
    fixture.componentRef.setInput('channel', channel);
    fixture.componentRef.setInput('offline', offline);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the official Twitch player iframe for a live channel (FR-011)', () => {
    const fixture = create(liveChannel);
    const iframe = fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement | null;

    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('src')).toContain('player.twitch.tv');
    expect(iframe?.getAttribute('src')).toContain('channel=shroud');
    expect(iframe?.getAttribute('title')).toContain('shroud');
    expect(fixture.nativeElement.querySelector('app-status-placeholder')).toBeNull();
  });

  it('renders the offline placeholder when `offline` is true (FR-017/CE01)', () => {
    const fixture = create(liveChannel, true);
    const element = fixture.nativeElement as HTMLElement;

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-status-placeholder')).not.toBeNull();
    expect(element.textContent).toContain('Canal offline');
  });

  it('renders the offline placeholder when the channel is already offline (FR-017/CE01)', () => {
    const fixture = create(offlineChannel);
    const element = fixture.nativeElement as HTMLElement;

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(element.textContent).toContain('Canal offline');
  });

  it('renders nothing when there is no channel and no offline flag', () => {
    const fixture = create(null);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-status-placeholder')).toBeNull();
  });
});
