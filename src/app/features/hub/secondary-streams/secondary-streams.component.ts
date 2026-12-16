import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Channel } from '../../../domain/models/channel';
import { StreamOverlayComponent } from '../stream-overlay/stream-overlay.component';

/**
 * Up to two secondary live streams rendered below the main player. Every
 * secondary embed reflects the focus-based mute from the store and requests
 * 360p (FR-018 / FR-019 / FR-010). The loop uses `track by login` so the
 * untouched secondary keeps its iframe during a swap (FR-014/FR-023). Hover is
 * forwarded so the store can move the "stream in focus" (FR-010/FR-012).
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
          [makePrimaryDisabled]="makePrimaryDisabled()"
          (makePrimary)="makePrimary.emit(channel.login)"
          (focusHover)="focusHover.emit(channel.login)"
          (focusLeave)="focusLeave.emit()"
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
  /** Logins currently muted after focus + overrides (FR-010/FR-012). */
  readonly mutedLogins = input<ReadonlySet<string>>(new Set());
  /** Disables "Tornar principal" while the main is offline/held (FR-013/edge case). */
  readonly makePrimaryDisabled = input(false);

  /** Emitted with the login to swap into the main slot (FR-012). */
  readonly makePrimary = output<string>();
  /** Emitted with the login whose overlay was hovered (FR-010). */
  readonly focusHover = output<string>();
  /** Emitted when the pointer leaves a secondary overlay (FR-012). */
  readonly focusLeave = output<void>();

  /** A secondary is muted unless the store's focus rule unmuted it (FR-010/FR-012). */
  mutedFor(channel: Channel): boolean {
    return this.mutedLogins().has(channel.login);
  }
}
