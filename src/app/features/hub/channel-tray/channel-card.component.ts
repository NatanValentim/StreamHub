import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Channel } from '../../../domain/models/channel';
import { LiveBadgeComponent } from '../../../shared/ui/live-badge.component';
import { ThumbnailPipe } from '../../../shared/util/thumbnail.pipe';

/**
 * A single followed channel in the tray (ui-contracts.md → ChannelCardComponent).
 * Renders the thumbnail (with placeholder fallback), the display name and the
 * "AO VIVO" badge only for live channels (FR-006/FR-008). Offline cards are
 * disabled so they cannot be promoted (CE02/FR-013).
 */
@Component({
  selector: 'app-channel-card',
  imports: [LiveBadgeComponent, ThumbnailPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      class="channel-card"
      type="button"
      [disabled]="isDisabled()"
      [attr.aria-label]="'Selecionar canal ' + channel().displayName"
      (click)="selected.emit()"
    >
      <img class="channel-thumb" [src]="channel().thumbnailUrl | thumbnail" alt="" />
      <span class="channel-name">{{ channel().displayName }}</span>
      <app-live-badge [visible]="channel().liveStatus === 'live'" />
    </button>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }

      .channel-card {
        display: grid;
        grid-template-columns: 88px minmax(0, 1fr) auto;
        align-items: center;
        gap: 0.75rem;
        width: 100%;
        padding: 0.5rem;
        border: 1px solid var(--sh-border);
        border-radius: 12px;
        background: var(--sh-surface-raised);
        color: inherit;
        cursor: pointer;
        text-align: left;
        transition:
          border-color 0.15s ease,
          box-shadow 0.15s ease;
      }

      .channel-card:not(:disabled):hover,
      .channel-card:not(:disabled):focus-visible {
        border-color: var(--sh-primary);
        box-shadow: 0 0 0 1px rgba(108, 59, 244, 0.35);
        outline: none;
      }

      .channel-card:disabled {
        cursor: not-allowed;
        opacity: 0.55;
      }

      .channel-thumb {
        width: 88px;
        height: 50px;
        border-radius: 8px;
        object-fit: cover;
        background: #0b0d1c;
      }

      .channel-name {
        overflow: hidden;
        font-size: 0.9rem;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ],
})
export class ChannelCardComponent {
  /** The followed channel to render. */
  readonly channel = input.required<Channel>();
  /** Extra disable flag (the card is already disabled for offline channels). */
  readonly disabled = input(false);

  /** Emitted when a live card is clicked (forwarded by the tray as `promote`). */
  readonly selected = output<void>();

  /** Offline channels cannot be promoted (CE02/FR-013). */
  readonly isDisabled = computed(() => this.disabled() || this.channel().liveStatus === 'offline');
}
