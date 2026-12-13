import { TestBed } from '@angular/core/testing';
import type { Channel } from '../../../domain/models/channel';
import { THUMBNAIL_PLACEHOLDER } from '../../../shared/util/thumbnail.pipe';
import { ChannelCardComponent } from './channel-card.component';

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
const noThumbnailChannel: Channel = { ...liveChannel, thumbnailUrl: null };

describe('ChannelCardComponent', () => {
  function create(channel: Channel) {
    TestBed.configureTestingModule({ imports: [ChannelCardComponent] });
    const fixture = TestBed.createComponent(ChannelCardComponent);
    fixture.componentRef.setInput('channel', channel);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the display name', () => {
    const fixture = create(liveChannel);

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('shroud');
  });

  it('shows the "AO VIVO" badge for live channels (FR-006)', () => {
    const fixture = create(liveChannel);

    expect(fixture.nativeElement.querySelector('mat-chip')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('AO VIVO');
  });

  it('hides the "AO VIVO" badge for offline channels (FR-006)', () => {
    const fixture = create(offlineChannel);

    expect(fixture.nativeElement.querySelector('mat-chip')).toBeNull();
  });

  it('uses the thumbnail placeholder when the thumbnail is null (FR-008/CE05)', () => {
    const fixture = create(noThumbnailChannel);
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    expect(img.getAttribute('src')).toBe(THUMBNAIL_PLACEHOLDER);
  });

  it('uses the channel thumbnail URL when present', () => {
    const fixture = create(liveChannel);
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    expect(img.getAttribute('src')).toBe('https://static-cdn.test/shroud.jpg');
  });

  it('disables the card for offline channels (CE02/FR-013)', () => {
    const fixture = create(offlineChannel);
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
  });

  it('emits selected when a live card is clicked', () => {
    const fixture = create(liveChannel);
    const onSelected = jest.fn();
    fixture.componentInstance.selected.subscribe(onSelected);

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();

    expect(onSelected).toHaveBeenCalledTimes(1);
  });
});
