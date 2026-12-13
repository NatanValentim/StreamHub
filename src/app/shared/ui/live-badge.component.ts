import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';

/**
 * "AO VIVO" badge rendered only for channels that are currently live
 * (FR-006 / ui-contracts.md).
 */
@Component({
  selector: 'app-live-badge',
  imports: [MatChipsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <mat-chip class="live-badge" aria-label="Canal transmitindo ao vivo">AO VIVO</mat-chip>
    }
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        --mat-chip-elevated-container-color: #e11d48;
        --mat-chip-label-text-color: #fff5f7;
        --mat-chip-label-text-size: 0.7rem;
        --mat-chip-label-text-weight: 700;
        --mat-chip-label-text-tracking: 0.08em;
        --mat-chip-container-height: 24px;
      }

      .live-badge {
        box-shadow: 0 0 12px rgba(225, 29, 72, 0.55);
      }
    `,
  ],
})
export class LiveBadgeComponent {
  /** When false, nothing is rendered (offline channels). */
  readonly visible = input<boolean>(true);
}
