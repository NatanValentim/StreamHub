import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { AppError } from '../../../core/errors/app-error';
import type { Channel } from '../../../domain/models/channel';
import type { ChatAvailability } from '../../../domain/models/chat-availability';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { SafeTwitchEmbedPipe } from '../../../shared/util/safe-twitch-embed.pipe';
import { twitchChatEmbedUrl, twitchEmbedParent } from '../../../shared/util/twitch-embed';

/**
 * The single chat panel of the main stream (FR-021/FR-022/FR-023). Exactly one
 * Twitch chat iframe is rendered, bound to the main channel; when the main
 * changes the same iframe is recreated (never duplicated). A `disabled` or
 * `unavailable` chat renders an empty state (FR-024/CE09) and a load failure
 * renders a retry state (FR-025/CE10).
 */
@Component({
  selector: 'app-live-chat',
  imports: [MatButtonModule, EmptyStateComponent, SafeTwitchEmbedPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="live-chat" aria-label="Chat da stream principal">
      @if (channel(); as featured) {
        @if (error()) {
          <app-empty-state
            title="Chat indisponível"
            message="Não foi possível carregar o chat. Tente novamente."
            [actionLabel]="'Tentar novamente'"
            (action)="retry.emit()"
          />
        } @else if (availability() === 'available') {
          <iframe
            class="live-chat-frame"
            [src]="chatUrl(featured.login) | safeTwitchEmbed"
            [title]="'Chat da Twitch — ' + featured.displayName"
            frameborder="0"
            scrolling="no"
          ></iframe>
        } @else {
          <app-empty-state
            title="Chat indisponível"
            message="O chat desta transmissão está desativado."
          />
        }
      } @else {
        <app-empty-state
          title="Chat"
          message="Selecione uma transmissão ao vivo para ver o chat."
        />
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        width: 100%;
        height: 100%;
      }

      .live-chat {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
      }

      .live-chat-frame {
        display: block;
        width: 100%;
        height: 100%;
        border: 1px solid var(--sh-border);
        border-radius: 16px;
        background: #05060f;
        box-shadow: 0 10px 34px rgba(6, 8, 20, 0.55);
      }

      .live-chat app-empty-state {
        display: block;
        height: 100%;
      }
    `,
  ],
})
export class LiveChatComponent {
  /** The main channel whose chat is embedded (FR-022). */
  readonly channel = input<Channel | null>(null);
  /** Whether the chat can be embedded (FR-024). */
  readonly availability = input<ChatAvailability>('available');
  /** Load failure to surface with a retry action (FR-025/CE10). */
  readonly error = input<AppError | null>(null);

  /** Emitted when the spectator asks to retry loading the chat (FR-025). */
  readonly retry = output<void>();

  /** Builds the official Twitch chat embed URL for a channel (FR-021). */
  chatUrl(channelLogin: string): string {
    return twitchChatEmbedUrl(channelLogin, twitchEmbedParent());
  }
}
