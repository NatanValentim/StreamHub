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
  category: 'Just Chatting',
  chatAvailability: 'available',
};

const otherLiveChannel: Channel = {
  login: 'gaules',
  displayName: 'Gaules',
  thumbnailUrl: 'https://static-cdn.test/gaules.jpg',
  liveStatus: 'live',
  title: 'CS2 — Major',
  viewerCount: 54321,
  category: 'Counter-Strike',
  chatAvailability: 'available',
};

describe('SecondaryStreamsComponent', () => {
  function create(channels: Channel[], mutedLogins: ReadonlySet<string> = new Set()) {
    TestBed.configureTestingModule({ imports: [SecondaryStreamsComponent] });
    const fixture = TestBed.createComponent(SecondaryStreamsComponent);
    fixture.componentRef.setInput('channels', channels);
    fixture.componentRef.setInput('mutedLogins', mutedLogins);
    fixture.detectChanges();
    return fixture;
  }

  it('renders an overlay per secondary channel (FR-018)', () => {
    const fixture = create([liveChannel, otherLiveChannel]);

    expect(fixture.nativeElement.querySelectorAll('app-stream-overlay')).toHaveLength(2);
  });

  it('renders the "Tornar principal" control on each secondary (FR-012)', () => {
    const fixture = create([liveChannel, otherLiveChannel]);

    const overlays = fixture.nativeElement.querySelectorAll('app-stream-overlay');
    expect(overlays).toHaveLength(2);
    for (const overlay of Array.from(overlays)) {
      expect(overlay.querySelectorAll('button')).toHaveLength(1);
    }
  });

  it('labels each overlay with its channel (FR-011/FR-019)', () => {
    const fixture = create([liveChannel]);

    const section = fixture.nativeElement.querySelector('app-stream-overlay .stream-overlay');
    expect(section?.getAttribute('aria-label')).toBe('Stream — shroud');
  });

  it('reflects the store muted set (FR-010)', () => {
    const fixture = create([liveChannel], new Set(['shroud']));
    const instance = fixture.componentInstance;

    expect(instance.mutedFor(liveChannel)).toBe(true);
  });

  it('reports a secondary as unmuted when it is not in the muted set (FR-010)', () => {
    const fixture = create([liveChannel]);
    const instance = fixture.componentInstance;

    expect(instance.mutedFor(liveChannel)).toBe(false);
  });

  it('forwards focusHover/focusLeave from a secondary overlay (FR-010/FR-012)', () => {
    const fixture = create([liveChannel, otherLiveChannel]);
    const hover = jest.fn();
    const leave = jest.fn();
    fixture.componentInstance.focusHover.subscribe(hover);
    fixture.componentInstance.focusLeave.subscribe(leave);

    const sections = fixture.nativeElement.querySelectorAll('app-stream-overlay .stream-overlay');
    sections[0].dispatchEvent(new MouseEvent('mouseenter'));
    sections[1].dispatchEvent(new MouseEvent('mouseleave'));

    expect(hover).toHaveBeenCalledWith('shroud');
    expect(leave).toHaveBeenCalled();
  });

  it('renders nothing when there are no secondary channels', () => {
    const fixture = create([]);

    expect(fixture.nativeElement.querySelector('app-stream-overlay')).toBeNull();
  });
});
