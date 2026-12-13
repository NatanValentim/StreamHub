import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Channel } from '../../../domain/models/channel';
import { StatusPlaceholderComponent } from '../../../shared/ui/status-placeholder.component';
import { StreamOverlayComponent } from '../stream-overlay/stream-overlay.component';

/**
 * Official Twitch player for the main stream, rendered larger than any other
 * surface (FR-011). Wraps the main channel in a `StreamOverlayComponent`
 * (`role="main"`); when the main channel goes offline the overlay is replaced
 * by an offline placeholder (FR-017/CE01).
 */
@Component({
  selector: 'app-main-stream',
  imports: [StatusPlaceholderComponent, StreamOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="main-stream" aria-label="Stream principal">
      @if (isOffline()) {
        <app-status-placeholder kind="offline" />
      } @else if (channel(); as featured) {
        <app-stream-overlay
          [channel]="featured"
          [role]="'main'"
          [muted]="muted()"
          [overlayActive]="overlayActive()"
          (toggleOverlay)="toggleOverlay.emit()"
          (toggleMute)="toggleMute.emit()"
        />
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }

      .main-stream {
        display: block;
        width: 100%;
      }

      .main-stream app-status-placeholder {
        display: block;
      }
    `,
  ],
})
export class MainStreamComponent {
  /** Channel currently featured in the main slot (may be null while loading). */
  readonly channel = input<Channel | null>(null);
  /** Forces the offline state even when a channel is supplied (FR-017/CE01). */
  readonly offline = input(false);
  /** Whether the main stream's OverLayer blocks clicks (null = active default). */
  readonly overlayActive = input<boolean | null>(null);
  /** Whether the main stream is muted (null = unmuted default). */
  readonly muted = input<boolean | null>(null);

  /** Emitted when the spectator toggles the main stream's OverLayer (FR-006). */
  readonly toggleOverlay = output<void>();
  /** Emitted when the spectator toggles the main stream's audio (FR-010). */
  readonly toggleMute = output<void>();

  /** The offline state wins over the embed (FR-017). */
  readonly isOffline = computed(() => this.offline() || this.channel()?.liveStatus === 'offline');
}
