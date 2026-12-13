import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Channel } from '../../../domain/models/channel';
import { StreamOverlayComponent } from '../stream-overlay/stream-overlay.component';

/**
 * Up to two secondary live streams rendered below the main player. Every
 * secondary embed is muted and requests 360p (FR-018 / FR-019). The loop uses
 * `track by login` so the untouched secondary keeps its iframe during a swap
 * (FR-014).
 */
@Component({
  selector: 'app-secondary-streams',
  imports: [StreamOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="secondary-streams" aria-label="Lives secundárias">
      @for (channel of channels(); track channel.login) {
        <app-stream-overlay
          [channel]="channel"
          [role]="'secondary'"
          [muted]="mutedFor(channel)"
          [overlayActive]="overlayActiveFor(channel)"
          [makePrimaryDisabled]="makePrimaryDisabled()"
          (toggleOverlay)="toggleOverlay.emit(channel.login)"
          (toggleMute)="toggleMute.emit(channel.login)"
          (makePrimary)="makePrimary.emit(channel.login)"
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

      .secondary-streams {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        width: 100%;
      }
    `,
  ],
})
export class SecondaryStreamsComponent {
  /** Live channels to embed, already capped at two by the store (FR-018). */
  readonly channels = input<Channel[]>([]);
  /** Logins with the OverLayer disabled; absence means active (FR-006). */
  readonly overlayDisabled = input<ReadonlySet<string>>(new Set());
  /** Explicit mute overrides per login; absence means muted by default (FR-011). */
  readonly mutedOverrides = input<ReadonlyMap<string, boolean>>(new Map());
  /** Disables "Tornar principal" while the main is offline/held (FR-013/edge case). */
  readonly makePrimaryDisabled = input(false);

  /** Emitted with the login whose OverLayer toggle was requested (FR-006). */
  readonly toggleOverlay = output<string>();
  /** Emitted with the login whose mute toggle was requested (FR-010). */
  readonly toggleMute = output<string>();
  /** Emitted with the login to swap into the main slot (FR-012). */
  readonly makePrimary = output<string>();

  /** The OverLayer blocks clicks unless the login is disabled (FR-006/FR-008). */
  overlayActiveFor(channel: Channel): boolean {
    return !this.overlayDisabled().has(channel.login);
  }

  /** A secondary is muted unless the login has an explicit override (FR-011). */
  mutedFor(channel: Channel): boolean {
    return this.mutedOverrides().get(channel.login) ?? true;
  }
}
