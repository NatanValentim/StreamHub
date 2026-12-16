import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  output,
  QueryList,
  ViewChildren,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { AppError } from '../../../core/errors/app-error';
import type { Channel } from '../../../domain/models/channel';
import type { ChatAvailability } from '../../../domain/models/chat-availability';
import type { ChatState } from '../../../domain/models/chat-state';
import { EmptyStateComponent } from '../../../shared/ui/empty-state.component';
import { SafeTwitchEmbedPipe } from '../../../shared/util/safe-twitch-embed.pipe';
import { twitchChatEmbedUrl, twitchEmbedParent } from '../../../shared/util/twitch-embed';

/**
 * The chat panel of the focused stream (FR-008…FR-013). Keeps one Twitch chat
 * iframe per available stream in display (up to three) alive in the DOM, shows
 * only the iframe of the stream in focus and gives it programmatic focus so the
 * spectator can type immediately. A `disabled`/`unavailable` chat renders an
 * empty state and a load failure renders a retry state, both only for the
 * active stream.
 */
@Component({
  selector: 'app-live-chat',
  imports: [MatButtonModule, EmptyStateComponent, SafeTwitchEmbedPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="live-chat" aria-label="Chat da stream em foco">
      @if (channels().length === 0) {
        <app-empty-state
          title="Chat"
          message="Selecione uma transmissão ao vivo para ver o chat."
        />
      } @else {
        @for (channel of channels(); track channel.login) {
          @if (availabilityFor(channel.login) === 'available') {
            <iframe
              #chatFrame
              class="live-chat-frame"
              [class.is-hidden]="channel.login !== activeLogin()"
              [attr.data-login]="channel.login"
              [src]="chatUrl(channel.login) | safeTwitchEmbed"
              [title]="'Chat da Twitch — ' + channel.displayName"
              frameborder="0"
              scrolling="no"
            ></iframe>
          }
        }

        @if (activeChannel(); as featured) {
          @if (errorFor(featured.login)) {
            <app-empty-state
              title="Chat indisponível"
              message="Não foi possível carregar o chat. Tente novamente."
              [actionLabel]="'Tentar novamente'"
              (action)="retry.emit(featured.login)"
            />
          } @else if (availabilityFor(featured.login) !== 'available') {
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

      .live-chat-frame.is-hidden {
        display: none;
      }

      .live-chat app-empty-state {
        display: block;
        height: 100%;
      }
    `,
  ],
})
export class LiveChatComponent {
  /** The streams in display whose chats are kept loaded (FR-008). */
  readonly channels = input<Channel[]>([]);
  /** The stream in focus; only its chat is visible and focused (FR-009/FR-011). */
  readonly activeLogin = input<string | null>(null);
  /** Availability/error per stream login (FR-008/FR-025). */
  readonly chatStates = input<Map<string, ChatState>>(new Map());

  /** Emitted with the login whose chat failed to load, for retry (FR-025). */
  readonly retry = output<string>();

  @ViewChildren('chatFrame', { read: ElementRef })
  private readonly chatFrames!: QueryList<ElementRef<HTMLIFrameElement>>;

  constructor() {
    // Move keyboard focus to the active chat whenever the focus (or the set of
    // rendered frames) changes. Focus on a cross-origin iframe is best-effort
    // (research.md R4), but guarantees the active chat is targeted.
    effect(() => {
      const login = this.activeLogin();
      this.channels();
      if (login === null) {
        return;
      }
      queueMicrotask(() => this.focusFrame(login));
    });
  }

  /** The channel in `channels` that matches `activeLogin`, if any. */
  readonly activeChannel = computed<Channel | null>(
    () => this.channels().find((channel) => channel.login === this.activeLogin()) ?? null,
  );

  /** Availability of a stream, defaulting to unavailable while unresolved (FR-024). */
  availabilityFor(login: string): ChatAvailability {
    return this.chatStates().get(login)?.availability ?? 'unavailable';
  }

  /** Load failure of a stream, if any (FR-025/CE10). */
  errorFor(login: string): AppError | null {
    return this.chatStates().get(login)?.loadError ?? null;
  }

  /** Builds the official Twitch chat embed URL for a channel (FR-021). */
  chatUrl(channelLogin: string): string {
    return twitchChatEmbedUrl(channelLogin, twitchEmbedParent());
  }

  /** Focuses the iframe of the active stream so typing starts immediately (FR-011/FR-013). */
  private focusFrame(login: string): void {
    const frame = this.chatFrames?.find((ref) => ref.nativeElement.dataset['login'] === login);
    frame?.nativeElement.focus();
  }
}
