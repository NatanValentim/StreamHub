import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

/**
 * Empty/guidance state, e.g. when the spectator follows no channels
 * (FR-009/CE03) or has no chat available (FR-024).
 */
@Component({
  selector: 'app-empty-state',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty-state" role="status" aria-live="polite">
      <h2 class="empty-title">{{ title() }}</h2>
      @if (message()) {
        <p class="empty-message">{{ message() }}</p>
      }
      @if (actionLabel(); as label) {
        <button mat-flat-button type="button" class="empty-action" (click)="action.emit()">
          {{ label }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      .empty-state {
        display: grid;
        justify-items: center;
        gap: 0.6rem;
        padding: 2rem 1.25rem;
        text-align: center;
        border: 1px dashed var(--sh-border);
        border-radius: 16px;
        background: var(--sh-surface-raised);
      }

      .empty-title {
        margin: 0;
        font-size: 1.05rem;
        letter-spacing: 0.03em;
      }

      .empty-message {
        margin: 0;
        max-width: 34ch;
        color: #b8bce0;
        font-size: 0.9rem;
      }

      .empty-action {
        margin-top: 0.4rem;
      }
    `,
  ],
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input<string>('');
  readonly actionLabel = input<string | null>(null);

  /** Emitted when the optional action button is pressed. */
  readonly action = output<void>();
}
