import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  OnDestroy,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import type { Channel } from '../../../domain/models/channel';
import {
  createTwitchEmbedPlayer,
  loadTwitchEmbedScript,
  twitchEmbedParent,
  type TwitchEmbed,
  type TwitchEmbedPlayer,
} from '../../../shared/util/twitch-embed';

/**
 * A single stream wrapped in an Overlay (ui-contracts.md → StreamOverlayComponent).
 * Renders the left-aligned header `Nome, Categoria - Espectadores`, the icon-only
 * controls on the right, the click-blocking OverLayer and the Twitch Interactive
 * Frame player (`Twitch.Embed`, `autoplay: true`). Reused by both the main slot
 * (`role="main"`) and the secondary slots (`role="secondary"`).
 */
@Component({
  selector: 'app-stream-overlay',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="stream-overlay" [attr.aria-label]="'Stream — ' + channel().displayName">
      <header class="stream-overlay-header">
        <span class="stream-overlay-title">{{ headerText() }}</span>
        <div class="stream-overlay-actions">
          <button
            mat-icon-button
            type="button"
            class="stream-overlay-button"
            [matTooltip]="'Ativar/Desativar OverLayer'"
            [attr.aria-label]="'Ativar/Desativar OverLayer'"
            (click)="toggleOverlay.emit()"
          >
            <mat-icon>{{ overlayIcon() }}</mat-icon>
          </button>
          <button
            mat-icon-button
            type="button"
            class="stream-overlay-button"
            [matTooltip]="'Ativar/Desativar som'"
            [attr.aria-label]="'Ativar/Desativar som'"
            (click)="toggleMute.emit()"
          >
            <mat-icon>{{ muteIcon() }}</mat-icon>
          </button>
          @if (role() === 'secondary') {
            <button
              mat-icon-button
              type="button"
              class="stream-overlay-button"
              [disabled]="makePrimaryDisabled()"
              [matTooltip]="'Tornar principal'"
              [attr.aria-label]="'Tornar principal'"
              (click)="makePrimary.emit()"
            >
              <mat-icon>swap_horiz</mat-icon>
            </button>
          }
        </div>
      </header>
      <div class="stream-overlay-video">
        <div [id]="containerId" class="stream-overlay-player"></div>
        <div
          class="stream-overlay-layer"
          [class.is-active]="effectiveOverlayActive()"
          aria-hidden="true"
        ></div>
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
      }

      .stream-overlay {
        display: block;
        width: 100%;
      }

      .stream-overlay-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.125rem 0.25rem 0.5rem;
      }

      .stream-overlay-title {
        overflow: hidden;
        min-width: 0;
        font-size: 0.9rem;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .stream-overlay-actions {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 0.125rem;
      }

      .stream-overlay-button {
        color: var(--sh-text, inherit);
      }

      .stream-overlay-video {
        position: relative;
        display: block;
        width: 100%;
      }

      .stream-overlay-player {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        border: 1px solid var(--sh-border);
        border-radius: 16px;
        background: #05060f;
        box-shadow:
          0 18px 60px rgba(6, 8, 20, 0.7),
          0 0 0 1px rgba(47, 111, 235, 0.12);
      }

      .stream-overlay-layer {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
      }

      .stream-overlay-layer.is-active {
        pointer-events: auto;
      }
    `,
  ],
})
export class StreamOverlayComponent implements AfterViewInit, OnDestroy {
  private static sequence = 0;

  /** The channel rendered by this overlay (FR-001). */
  readonly channel = input.required<Channel>();
  /** Slot the stream occupies: main or secondary (FR-012/FR-019). */
  readonly role = input<'main' | 'secondary'>('secondary');
  /** Effective muted state from the store; null falls back to the role default. */
  readonly muted = input<boolean | null>(null);
  /** Whether the OverLayer blocks clicks; null falls back to active (FR-006). */
  readonly overlayActive = input<boolean | null>(null);
  /** Disables "Tornar principal" when the main is offline/held (FR-013/edge case). */
  readonly makePrimaryDisabled = input(false);

  /** Requests toggling the click-blocking OverLayer (FR-006). */
  readonly toggleOverlay = output<void>();
  /** Requests toggling the audio of this stream (FR-010). */
  readonly toggleMute = output<void>();
  /** Requests swapping this secondary into the main slot (FR-012). */
  readonly makePrimary = output<void>();

  /** Main is unmuted and secondary muted by default (data-model.md §2). */
  readonly effectiveMuted = computed(() => this.muted() ?? this.role() === 'secondary');
  /** The OverLayer is active (click-blocking) by default (data-model.md §2). */
  readonly effectiveOverlayActive = computed(() => this.overlayActive() ?? true);

  /** Left-aligned header `Nome, Categoria - Espectadores` (FR-002/FR-003). */
  readonly headerText = computed(() => {
    const channel = this.channel();
    return `${channel.displayName}, ${channel.category ?? '—'} - ${channel.viewerCount ?? '—'}`;
  });

  /** Icon for the OverLayer toggle (active = blocking). */
  readonly overlayIcon = computed(() =>
    this.effectiveOverlayActive() ? 'layers' : 'layers_clear',
  );
  /** Icon for the mute toggle (volume up/off by state). */
  readonly muteIcon = computed(() => (this.effectiveMuted() ? 'volume_off' : 'volume_up'));

  /** Unique, stable container id consumed by `createTwitchEmbedPlayer`. */
  readonly containerId = `twitch-embed-${StreamOverlayComponent.sequence++}`;

  private embed: TwitchEmbed | null = null;
  private player: TwitchEmbedPlayer | null = null;
  private playerReady = false;
  private viewReady = false;
  private mountedKey = '';
  private scriptLoading = false;

  constructor() {
    // Mute is applied in place via the player API — never by re-embedding (FR-016).
    effect(() => {
      const muted = this.effectiveMuted();
      if (this.playerReady) {
        this.player?.setMuted(muted);
      }
    });

    // The player depends only on (login, role); header fields never re-embed (FR-004).
    effect(() => {
      const key = `${this.channel().login}|${this.role()}`;
      if (this.viewReady && key !== this.mountedKey) {
        this.mountPlayer();
      }
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.ensurePlayer();
  }

  ngOnDestroy(): void {
    this.destroyPlayer();
  }

  /** Loads the embed script once, then mounts the player (R7). */
  private ensurePlayer(): void {
    if (this.isTwitchAvailable()) {
      this.mountPlayer();
      return;
    }
    if (this.scriptLoading) {
      return;
    }
    this.scriptLoading = true;
    loadTwitchEmbedScript()
      .then(() => {
        this.scriptLoading = false;
        this.mountPlayer();
      })
      .catch(() => {
        this.scriptLoading = false;
      });
  }

  /** (Re)creates the Interactive Frame for the current (login, role). */
  private mountPlayer(): void {
    this.destroyPlayer();
    this.mountedKey = `${this.channel().login}|${this.role()}`;

    const embed = createTwitchEmbedPlayer(this.containerId, {
      channel: this.channel().login,
      muted: this.effectiveMuted(),
      parent: twitchEmbedParent(),
    });
    if (!embed) {
      return;
    }

    this.embed = embed;
    this.player = embed.getPlayer();
    this.playerReady = false;

    const readyEvent = this.readyEvent();
    embed.addEventListener(readyEvent, () => {
      this.playerReady = true;
      this.applyPlayerState();
    });
  }

  private destroyPlayer(): void {
    this.embed = null;
    this.player = null;
    this.playerReady = false;
  }

  /** Applies muted/quality only after the player signals READY (R4/R7). */
  private applyPlayerState(): void {
    if (!this.player || !this.playerReady) {
      return;
    }
    this.player.setMuted(this.effectiveMuted());
    if (this.role() === 'secondary') {
      this.player.setQuality('360p');
    }
  }

  private isTwitchAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.Twitch);
  }

  private readyEvent(): string {
    return window.Twitch?.Player?.READY ?? 'ready';
  }
}
