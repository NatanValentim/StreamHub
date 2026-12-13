import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Kinds of placeholder needed by the hub (ui-contracts.md). */
export type StatusPlaceholderKind = 'offline' | 'unavailable';

/**
 * Visual placeholder for the offline main stream (FR-017/CE01) and for an
 * unavailable tray (FR-010/CE06).
 */
@Component({
  selector: 'app-status-placeholder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="status-placeholder" role="status" aria-live="polite">
      <span class="status-icon" aria-hidden="true">{{ icon() }}</span>
      <p class="status-title">{{ title() }}</p>
      <p class="status-message">{{ message() }}</p>
    </div>
  `,
  styles: [
    `
      .status-placeholder {
        display: grid;
        place-content: center;
        gap: 0.35rem;
        min-height: 220px;
        padding: 2rem;
        text-align: center;
        border: 1px dashed var(--sh-border);
        border-radius: 16px;
        background:
          radial-gradient(circle at 50% 30%, rgba(108, 59, 244, 0.16), transparent 70%),
          var(--sh-surface-raised);
      }

      .status-icon {
        font-size: 2rem;
        line-height: 1;
        color: var(--sh-tertiary);
      }

      .status-title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        letter-spacing: 0.03em;
      }

      .status-message {
        margin: 0;
        color: #b8bce0;
        font-size: 0.9rem;
      }
    `,
  ],
})
export class StatusPlaceholderComponent {
  readonly kind = input<StatusPlaceholderKind>('offline');

  readonly title = computed(() =>
    this.kind() === 'offline' ? 'Canal offline' : 'Canais indisponíveis no momento',
  );

  readonly message = computed(() =>
    this.kind() === 'offline'
      ? 'Este canal não está transmitindo agora.'
      : 'Não foi possível atualizar a lista. Tente novamente em instantes.',
  );

  readonly icon = computed(() => (this.kind() === 'offline' ? '◼' : '⚠'));
}
