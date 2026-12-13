import { TestBed } from '@angular/core/testing';
import type { Channel } from '../../../domain/models/channel';
import { SecondaryStreamsComponent } from './secondary-streams.component';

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

describe('SecondaryStreamsComponent', () => {
  function create(channels: Channel[]) {
    TestBed.configureTestingModule({ imports: [SecondaryStreamsComponent] });
    const fixture = TestBed.createComponent(SecondaryStreamsComponent);
    fixture.componentRef.setInput('channels', channels);
    fixture.detectChanges();
    return fixture;
  }

  it('renders an iframe per secondary channel (FR-018)', () => {
    const fixture = create([liveChannel, otherLiveChannel]);

    const iframes = fixture.nativeElement.querySelectorAll('iframe');
    expect(iframes).toHaveLength(2);
  });

  it('builds muted 360p embeds for every secondary (FR-019)', () => {
    const fixture = create([liveChannel, otherLiveChannel]);

    for (const iframe of fixture.nativeElement.querySelectorAll('iframe')) {
      const src = iframe.getAttribute('src') ?? '';
      expect(src).toContain('player.twitch.tv');
      expect(src).toContain('muted=true');
      expect(src).toContain('quality=360p');
    }
  });

  it('uses the channel login in the embed and a descriptive title (FR-011/FR-019)', () => {
    const fixture = create([liveChannel]);

    const iframe = fixture.nativeElement.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toContain('channel=shroud');
    expect(iframe.getAttribute('title')).toContain('shroud');
  });

  it('renders nothing when there are no secondary channels', () => {
    const fixture = create([]);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
  });
});
