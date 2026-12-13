import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { ChannelTrayComponent } from './channel-tray/channel-tray.component';
import { HubStore } from './hub.store';
import { LiveChatComponent } from './live-chat/live-chat.component';
import { MainStreamComponent } from './main-stream/main-stream.component';
import { SecondaryStreamsComponent } from './secondary-streams/secondary-streams.component';

/**
 * Hub screen shell reached right after a successful login (FR-002).
 *
 * Loads the followed channels on init, starts the periodic tray refresh and
 * renders the tray (left), the main stream with up to two secondary streams
 * (center) and the chat (right) in the hub grid (R7). The grid fills the
 * viewport height without page scroll (FR-001).
 */
@Component({
  selector: 'app-hub-page',
  imports: [
    ChannelTrayComponent,
    LiveChatComponent,
    MainStreamComponent,
    SecondaryStreamsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hub-page" aria-label="Hub de streams">
      <div class="hub-grid">
        <app-channel-tray
          class="hub-tray"
          [channels]="hubStore.trayChannels()"
          [state]="hubStore.trayState()"
          (promote)="onPromote($event)"
          (retry)="onRetry()"
        />
        <main class="hub-main">
          <app-main-stream
            [channel]="hubStore.mainChannel()"
            [muted]="hubStore.mainMuted()"
            [overlayActive]="hubStore.mainOverlayActive()"
            (toggleOverlay)="onToggleOverlayMain()"
            (toggleMute)="onToggleMuteMain()"
          />
          <app-secondary-streams
            [channels]="hubStore.secondaryChannels()"
            [mutedOverrides]="hubStore.mutedOverrides()"
            [overlayDisabled]="hubStore.overlayDisabled()"
            [makePrimaryDisabled]="!hubStore.mainIsLive()"
            (toggleOverlay)="hubStore.toggleOverlay($event)"
            (toggleMute)="hubStore.toggleMute($event)"
            (makePrimary)="hubStore.swapWithMain($event)"
          />
        </main>
        <app-live-chat
          class="hub-chat"
          [channel]="hubStore.chatChannel()"
          [availability]="hubStore.chatAvailability()"
          [error]="hubStore.chatError()"
          (retry)="onChatRetry()"
        />
      </div>
    </section>
  `,
  styles: [
    `
      .hub-page {
        display: flex;
        flex-direction: column;
        height: 100%;
      }

      .hub-grid {
        flex: 1 1 auto;
        min-height: 0;
        display: grid;
        grid-template-columns: 280px minmax(0, 1fr) 320px;
        gap: 1.5rem;
        align-items: stretch;
        width: 100%;
        max-width: 1440px;
        margin: 0 auto;
        padding: 1.5rem 1.25rem;
        background: radial-gradient(circle at 50% 0%, rgba(47, 111, 235, 0.14), transparent 55%);
      }

      .hub-tray {
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
      }

      .hub-main {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        width: 100%;
        min-width: 0;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
      }

      .hub-chat {
        min-width: 0;
        min-height: 0;
      }

      @media (max-width: 1180px) {
        .hub-grid {
          grid-template-columns: 260px minmax(0, 1fr);
        }

        .hub-chat {
          grid-column: 1 / -1;
        }
      }

      @media (max-width: 760px) {
        .hub-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
})
export class HubPage implements OnInit, OnDestroy {
  readonly hubStore = inject(HubStore);

  ngOnInit(): void {
    void this.hubStore.load();
    this.hubStore.startAutoRefresh();
  }

  ngOnDestroy(): void {
    this.hubStore.stopAutoRefresh();
  }

  /** Promotes the clicked tray channel to the main stream (FR-014). */
  onPromote(login: string): void {
    this.hubStore.promote(login);
  }

  /** Toggles the main stream's OverLayer (FR-006). */
  onToggleOverlayMain(): void {
    const main = this.hubStore.mainChannel();
    if (main !== null) {
      this.hubStore.toggleOverlay(main.login);
    }
  }

  /** Toggles the main stream's audio (FR-010). */
  onToggleMuteMain(): void {
    const main = this.hubStore.mainChannel();
    if (main !== null) {
      this.hubStore.toggleMute(main.login);
    }
  }

  /** Manual retry after the tray becomes unavailable (FR-010). */
  onRetry(): void {
    void this.hubStore.refresh('manual');
  }

  /** Manual retry after the chat fails to load (FR-025/CE10). */
  onChatRetry(): void {
    this.hubStore.retryChat();
  }
}
