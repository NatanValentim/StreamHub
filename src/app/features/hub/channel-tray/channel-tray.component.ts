import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { Channel } from '../../../domain/models/channel';
import type { TrayState } from '../../../domain/models/tray-state';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { StatusPlaceholderComponent } from '../../../shared/ui/status-placeholder.component';
import { ChannelCardComponent } from './channel-card.component';

/** Number of channels shown per tray page (FR-006/FR-007). */
const PAGE_SIZE = 8;

/**
 * Left column of the hub: the followed channels tray (ui-contracts.md →
 * ChannelTrayComponent). Renders the guidance state when empty (FR-009/CE03),
 * a loading skeleton, an unavailable band with retry (FR-010/CE06) and, when
 * ready, a paginated list of `PAGE_SIZE` cards with "Anterior"/"Próximo"
 * controls (FR-007/FR-008).
 */
@Component({
  selector: 'app-channel-tray',
  imports: [MatButtonModule, ChannelCardComponent, EmptyStateComponent, StatusPlaceholderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="channel-tray" aria-label="Canais seguidos">
      @if (state() === 'loading') {
        <div class="tray-loading" role="status" aria-live="polite">
          <span class="tray-loading-label">Carregando canais…</span>
          <div class="tray-skeleton" aria-hidden="true">
            <span class="tray-skeleton-card"></span>
            <span class="tray-skeleton-card"></span>
            <span class="tray-skeleton-card"></span>
          </div>
        </div>
      } @else if (state() === 'unavailable') {
        <div class="tray-unavailable">
          <app-status-placeholder kind="unavailable" />
          <button mat-button type="button" class="tray-retry" (click)="retry.emit()">
            Tentar novamente
          </button>
        </div>
      } @else {
        <div class="tray-list">
          @for (channel of visibleChannels(); track channel.login) {
            <app-channel-card [channel]="channel" (selected)="promote.emit(channel.login)" />
          } @empty {
            <app-empty-state
              title="Nenhum canal seguido"
              message="Siga canais na Twitch para começar."
            />
          }
        </div>
        @if (totalPages() > 1) {
          <div class="tray-pagination" aria-label="Paginação dos canais">
            <button
              mat-button
              type="button"
              class="tray-page-btn"
              [disabled]="isFirstPage()"
              (click)="previousPage()"
            >
              Anterior
            </button>
            <button
              mat-button
              type="button"
              class="tray-page-btn"
              [disabled]="isLastPage()"
              (click)="nextPage()"
            >
              Próximo
            </button>
          </div>
        }
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }

      .channel-tray {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }

      .tray-list {
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }

      .tray-pagination {
        display: flex;
        justify-content: space-between;
        gap: 0.5rem;
      }

      .tray-loading {
        display: grid;
        gap: 0.75rem;
      }

      .tray-loading-label {
        color: #b8bce0;
        font-size: 0.8rem;
        letter-spacing: 0.04em;
      }

      .tray-skeleton {
        display: grid;
        gap: 0.6rem;
      }

      .tray-skeleton-card {
        height: 68px;
        border-radius: 12px;
        background: linear-gradient(90deg, #13172e 25%, #1a1f40 50%, #13172e 75%);
        background-size: 200% 100%;
        animation: sh-tray-shimmer 1.3s ease-in-out infinite;
      }

      .tray-unavailable {
        display: grid;
        justify-items: center;
        gap: 0.75rem;
      }

      @keyframes sh-tray-shimmer {
        0% {
          background-position: 200% 0;
        }
        100% {
          background-position: -200% 0;
        }
      }
    `,
  ],
})
export class ChannelTrayComponent {
  /** Followed channels to show, already sorted live-first by the store (FR-006). */
  readonly channels = input<Channel[]>([]);
  /** Tray lifecycle: loading / ready / empty / unavailable (FR-009/FR-010). */
  readonly state = input<TrayState>('idle');

  /** Current page index (0-based) — presentation state (FR-007). */
  private readonly pageIndexState = signal(0);

  /** Effective page, clamped so a shrinking list never points at an empty page. */
  readonly currentPage = computed(() =>
    Math.min(this.pageIndexState(), Math.max(0, this.totalPages() - 1)),
  );

  /** Number of pages of `PAGE_SIZE` channels (0 when the list is empty). */
  readonly totalPages = computed(() => Math.ceil(this.channels().length / PAGE_SIZE));

  /** The channels visible on the current page (FR-007). */
  readonly visibleChannels = computed(() => {
    const start = this.currentPage() * PAGE_SIZE;
    return this.channels().slice(start, start + PAGE_SIZE);
  });

  /** Whether the current page is the first (FR-009). */
  readonly isFirstPage = computed(() => this.currentPage() === 0);

  /** Whether the current page is the last (FR-009). */
  readonly isLastPage = computed(() => this.currentPage() >= this.totalPages() - 1);

  /** Emitted with the login of a selected live channel (FR-014). */
  readonly promote = output<string>();
  /** Emitted when the spectator asks to retry after an outage (FR-010). */
  readonly retry = output<void>();

  /** Advances to the next page, bounded by the last page (FR-008). */
  nextPage(): void {
    this.pageIndexState.update((page) => Math.min(page + 1, Math.max(0, this.totalPages() - 1)));
  }

  /** Returns to the previous page, bounded by the first page (FR-008). */
  previousPage(): void {
    this.pageIndexState.update((page) => Math.max(page - 1, 0));
  }
}
