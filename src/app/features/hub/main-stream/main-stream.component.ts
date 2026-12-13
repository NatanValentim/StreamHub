import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusPlaceholderComponent } from '../../../shared/ui/status-placeholder.component';
import { SafeTwitchEmbedPipe } from '../../../shared/util/safe-twitch-embed.pipe';
import { twitchEmbedParent, twitchPlayerEmbedUrl } from '../../../shared/util/twitch-embed';
import type { Channel } from '../../../domain/models/channel';

/**
 * Official Twitch player for the main stream, rendered larger than any other
 * surface (FR-011). When the main channel goes offline the player is replaced
 * by an offline placeholder (FR-017/CE01).
 */
@Component({
  selector: 'app-main-stream',
  imports: [SafeTwitchEmbedPipe, StatusPlaceholderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="main-stream" aria-label="Stream principal">
      @if (isOffline()) {
        <app-status-placeholder kind="offline" />
      } @else if (channel(); as featured) {
        <iframe
          class="main-stream-frame"
          [src]="playerUrl(featured.login) | safeTwitchEmbed"
          [title]="'Player da Twitch — ' + featured.displayName"
          frameborder="0"
          scrolling="no"
          allowfullscreen
          allow="autoplay; fullscreen"
        ></iframe>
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

      .main-stream-frame {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        border: 1px solid var(--sh-border);
        border-radius: 16px;
        background: #05060f;
        box-shadow:
          0 18px 60px rgba(6, 8, 20, 0.7),
          0 0 0 1px rgba(47, 111, 235, 0.12);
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

  /** The offline state wins over the embed (FR-017). */
  readonly isOffline = computed(
    () => this.offline() || this.channel()?.liveStatus === 'offline',
  );

  /** Builds the trusted Twitch player URL for the given channel (FR-011). */
  playerUrl(channelLogin: string): string {
    return twitchPlayerEmbedUrl(channelLogin, twitchEmbedParent());
  }
}
