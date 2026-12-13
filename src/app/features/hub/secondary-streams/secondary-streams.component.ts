import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Channel } from '../../../domain/models/channel';
import { SafeTwitchEmbedPipe } from '../../../shared/util/safe-twitch-embed.pipe';
import { twitchEmbedParent, twitchPlayerEmbedUrl } from '../../../shared/util/twitch-embed';

/**
 * Up to two secondary live streams rendered below the main player. Every
 * secondary embed is muted and requests 360p (FR-018 / FR-019).
 */
@Component({
  selector: 'app-secondary-streams',
  imports: [SafeTwitchEmbedPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="secondary-streams" aria-label="Lives secundárias">
      @for (channel of channels(); track channel.login) {
        <iframe
          class="secondary-frame"
          [src]="playerUrl(channel.login) | safeTwitchEmbed"
          [title]="'Player da Twitch — ' + channel.displayName"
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

      .secondary-streams {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        width: 100%;
      }

      .secondary-frame {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        border: 1px solid var(--sh-border);
        border-radius: 12px;
        background: #05060f;
        box-shadow: 0 10px 34px rgba(6, 8, 20, 0.55);
      }
    `,
  ],
})
export class SecondaryStreamsComponent {
  /** Live channels to embed, already capped at two by the store (FR-018). */
  readonly channels = input<Channel[]>([]);

  /** Builds a muted 360p Twitch player URL for a secondary channel (FR-019). */
  playerUrl(channelLogin: string): string {
    return twitchPlayerEmbedUrl(channelLogin, twitchEmbedParent(), {
      muted: true,
      quality: '360p',
    });
  }
}
