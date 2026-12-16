import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, timer, type Subscription } from 'rxjs';
import { ChatClient } from '../../data/chat.client';
import { FollowingClient } from '../../data/following.client';
import { REFRESH_INTERVAL_MS } from '../../core/config/app-config';
import type { AppError } from '../../core/errors/app-error';
import { toAppError } from '../../core/http/error.interceptor';
import { NotificationService } from '../../core/http/notification.service';
import type { Channel } from '../../domain/models/channel';
import type { ChatState } from '../../domain/models/chat-state';
import type { RefreshTrigger } from '../../domain/models/refresh-trigger';
import type { TrayState } from '../../domain/models/tray-state';

/**
 * FR-006 — orders the tray with live channels first, preserving the relative
 * order within each group. `Array.prototype.sort` is stable in ES2019+, so a
 * comparator returning 0 for same-status channels keeps their input order.
 */
function byLiveFirst(a: Channel, b: Channel): number {
  if (a.liveStatus === b.liveStatus) {
    return 0;
  }
  return a.liveStatus === 'live' ? -1 : 1;
}

/**
 * Hub state and business rules (data-model.md → HubState, R3).
 *
 * Single source of truth for the followed channels, the current main stream and
 * the tray lifecycle. Business rules live here (Constituição II) so the
 * components stay presentation-only.
 */
@Injectable({ providedIn: 'root' })
export class HubStore {
  private readonly followingClient = inject(FollowingClient);
  private readonly chatClient = inject(ChatClient);
  private readonly notifications = inject(NotificationService);
  private readonly refreshIntervalMs = inject(REFRESH_INTERVAL_MS);

  private readonly channelsState = signal<Channel[]>([]);
  private readonly mainChannelLoginState = signal<string | null>(null);
  private readonly trayStateState = signal<TrayState>('idle');
  private readonly lastErrorState = signal<AppError | null>(null);
  private readonly requestSeqState = signal(0);
  /** Login of a main that went offline and is held until it returns live (FR-017/CE01). */
  private readonly lockedMainLoginState = signal<string | null>(null);
  /** Up to two secondary live channel logins (FR-018). */
  private readonly secondaryLoginsState = signal<string[]>([]);
  /** Login of the stream in focus; null means the main is in focus (FR-010/FR-012). */
  private readonly activeStreamLoginState = signal<string | null>(null);
  /** Chat availability/error per displayed stream login (FR-008/FR-009). */
  private readonly chatStatesState = signal<Map<string, ChatState>>(new Map());

  private autoRefreshSubscription: Subscription | null = null;
  private refreshing = false;

  /** Followed channels (FR-004). */
  readonly channels = this.channelsState.asReadonly();
  /** Login of the single current main channel, or null when none selected (FR-012). */
  readonly mainChannelLogin = this.mainChannelLoginState.asReadonly();
  /** Tray lifecycle (FR-009/FR-010). */
  readonly trayState = this.trayStateState.asReadonly();
  /** Last failure surfaced to the UI, if any. */
  readonly lastError = this.lastErrorState.asReadonly();
  /** Monotonic sequence for "last interaction wins" (FR-016/CE08). */
  readonly requestSeq = this.requestSeqState.asReadonly();
  /** Main channel held offline until it returns live, if any (FR-017/CE01). */
  readonly lockedMainLogin = this.lockedMainLoginState.asReadonly();
  /** Logins of the up-to-two secondary live channels (FR-018). */
  readonly secondaryLogins = this.secondaryLoginsState.asReadonly();
  /** Login of the stream in focus; null means the main (FR-010/FR-012). */
  readonly activeStreamLogin = this.activeStreamLoginState.asReadonly();
  /** Chat availability/error per displayed stream login (FR-008/FR-009). */
  readonly chatStates = this.chatStatesState.asReadonly();

  /** The single main channel derived from `mainChannelLogin` (FR-012). */
  readonly mainChannel = computed<Channel | null>(
    () =>
      this.channelsState().find((channel) => channel.login === this.mainChannelLoginState()) ??
      null,
  );

  /** True while there is at least one followed channel (FR-009). */
  readonly hasChannels = computed(() => this.channelsState().length > 0);

  /** Followed channels shown in the tray — every channel except the main, live first (FR-005/FR-006). */
  readonly trayChannels = computed(() =>
    this.channelsState()
      .filter((channel) => channel.login !== this.mainChannelLoginState())
      .sort(byLiveFirst),
  );

  /** Up to two secondary live channels rendered below the main (FR-018). */
  readonly secondaryChannels = computed<Channel[]>(() =>
    this.secondaryLoginsState()
      .map((login) => this.channelsState().find((channel) => channel.login === login))
      .filter((channel): channel is Channel => channel !== undefined),
  );

  /** The stream in focus: an explicit hover focus, else the main (data-model.md §2). */
  readonly activeLogin = computed<string | null>(
    () => this.activeStreamLoginState() ?? this.mainChannelLoginState(),
  );

  /** The chat panel follows the focused stream (data-model.md §3). */
  readonly activeChatLogin = computed<string | null>(() => this.activeLogin());

  /** Up to three live channels currently in a display slot (main + secondaries). */
  readonly displayedLiveChannels = computed<Channel[]>(() => {
    const main = this.mainChannel();
    const displayed =
      main !== null ? [main, ...this.secondaryChannels()] : this.secondaryChannels();
    return displayed.filter((channel) => channel.liveStatus === 'live');
  });

  /** Effective muted state of the current main, by focus (FR-010/FR-012). */
  readonly mainMuted = computed<boolean>(() => {
    const main = this.mainChannel();
    return main === null ? false : this.effectiveMuted(main.login);
  });

  /** Logins currently muted after applying focus and overrides (FR-010/FR-012/FR-018). */
  readonly mutedLogins = computed<ReadonlySet<string>>(() => {
    const muted = new Set<string>();
    for (const channel of this.channelsState()) {
      if (this.effectiveMuted(channel.login)) {
        muted.add(channel.login);
      }
    }
    return muted;
  });

  /** True while the current main is live (enables "Tornar principal" — FR-012/FR-013). */
  readonly mainIsLive = computed<boolean>(() => this.mainChannel()?.liveStatus === 'live');

  /**
   * Initial load of the followed channels (FR-004). Delegates to
   * {@link refresh} with the `'initial'` trigger so selection and error
   * handling stay in one place.
   */
  async load(): Promise<void> {
    await this.refresh('initial');
  }

  /**
   * Fetches the followed channels and reconciles live status and thumbnails
   * (FR-007). The `'initial'` trigger auto-selects the first live channel as
   * main; `'interval'`/`'manual'` reconcile in place without replacing the
   * current main. On a failure the tray is marked `'unavailable'` and, when the
   * error is retriable (backoff already exhausted), the spectator is notified
   * (FR-010/CE06).
   */
  async refresh(trigger: RefreshTrigger): Promise<void> {
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;

    // Background interval refreshes must not flash the loading skeleton.
    if (trigger !== 'interval') {
      this.trayStateState.set('loading');
    }
    this.lastErrorState.set(null);

    try {
      const fresh = await firstValueFrom(this.followingClient.getFollowing());

      if (trigger === 'initial') {
        this.channelsState.set(fresh);
        this.selectInitialMain(fresh);
      } else {
        this.applyReconciliation(fresh);
      }

      this.trayStateState.set(this.channelsState().length > 0 ? 'ready' : 'empty');
    } catch (error) {
      const appError = toAppError(error);
      this.lastErrorState.set(appError);
      this.trayStateState.set('unavailable');
      if (appError.retriable) {
        this.notifications.notify(appError);
      }
    } finally {
      this.refreshing = false;
    }
  }

  /**
   * Starts the periodic tray refresh (R9/FR-007). The first tick fires after
   * `REFRESH_INTERVAL_MS` (not immediately) because {@link load} has already
   * performed the initial fetch.
   */
  startAutoRefresh(): void {
    this.stopAutoRefresh();
    this.autoRefreshSubscription = timer(this.refreshIntervalMs, this.refreshIntervalMs).subscribe(
      () => {
        void this.refresh('interval');
      },
    );
  }

  /** Cancels the periodic tray refresh (R9). */
  stopAutoRefresh(): void {
    this.autoRefreshSubscription?.unsubscribe();
    this.autoRefreshSubscription = null;
  }

  /**
   * Marks the current main channel offline and holds it in place (FR-017/CE01).
   *
   * The offline main keeps its slot (the player shows the offline state) and is
   * blocked from being re-promoted — including by auto-selection — until it
   * comes back live.
   */
  onChannelWentOffline(): void {
    const login = this.mainChannelLoginState();
    if (login === null) {
      return;
    }

    this.channelsState.update((channels) =>
      channels.map((channel) =>
        channel.login === login ? { ...channel, liveStatus: 'offline' as const } : channel,
      ),
    );
    this.lockedMainLoginState.set(login);
  }

  /**
   * Selects up to two secondary live channels, excluding the main (FR-018).
   * Offline channels are never promoted to a secondary slot.
   */
  assignSecondaries(): void {
    const mainLogin = this.mainChannelLoginState();
    const secondaries = this.channelsState()
      .filter((channel) => channel.login !== mainLogin && channel.liveStatus === 'live')
      .slice(0, 2)
      .map((channel) => channel.login);

    this.secondaryLoginsState.set(secondaries);
  }

  /**
   * Syncs the per-stream chat panels with the streams currently in display
   * (FR-008/FR-009). Creates an entry for each displayed live channel (seeded
   * with its known `chatAvailability`) and re-fetches the authoritative value.
   * Entries for streams that left the display are dropped.
   */
  private syncChats(): void {
    const displayed = this.displayedLiveChannels();

    this.chatStatesState.update((current) => {
      const next = new Map<string, ChatState>();
      for (const channel of displayed) {
        next.set(
          channel.login,
          current.get(channel.login) ?? {
            channelLogin: channel.login,
            availability: channel.chatAvailability,
            loadError: null,
          },
        );
      }
      return next;
    });

    for (const channel of displayed) {
      this.loadChat(channel.login);
    }
  }

  /**
   * Fetches the authoritative chat availability for a stream and updates its
   * entry in {@link chatStates} (FR-024). A failure marks that stream retriable
   * (FR-025/CE10). Results are dropped when the stream has since left the
   * display, keeping the map scoped to displayed streams (FR-023/CE11).
   */
  private loadChat(login: string): void {
    this.chatClient.getChatInfo(login).subscribe({
      next: (availability) => {
        if (!this.isDisplayed(login)) {
          return;
        }
        this.setChatState({ channelLogin: login, availability, loadError: null });
      },
      error: (error: unknown) => {
        if (!this.isDisplayed(login)) {
          return;
        }
        this.setChatState({
          channelLogin: login,
          availability: 'unavailable',
          loadError: toAppError(error),
        });
      },
    });
  }

  /** Retries the chat availability fetch for a stream after a failure (FR-025/CE10). */
  retryChat(login: string): void {
    this.loadChat(login);
  }

  /** True while `login` is still in a display slot (FR-023/CE11). */
  private isDisplayed(login: string): boolean {
    return this.displayedLiveChannels().some((channel) => channel.login === login);
  }

  /** Replaces the chat state entry for a login immutably (FR-008). */
  private setChatState(state: ChatState): void {
    this.chatStatesState.update((current) => {
      const next = new Map(current);
      next.set(state.channelLogin, state);
      return next;
    });
  }

  /** Effective muted for a channel: derived only from the focused stream (FR-010/FR-012). */
  effectiveMuted(login: string): boolean {
    return login !== this.activeLogin();
  }

  /** Puts the focus on a displayed secondary (hover); no-op otherwise (FR-010/FR-012). */
  focusStream(login: string): void {
    if (!this.secondaryLoginsState().includes(login)) {
      return;
    }
    this.activeStreamLoginState.set(login);
  }

  /** Returns the focus to the main stream (mouseout — FR-012). */
  resetFocus(): void {
    this.activeStreamLoginState.set(null);
  }

  /**
   * Swaps a live secondary into the main slot (FR-012/FR-013/FR-014/FR-015).
   * The untouched secondary keeps its login (and therefore its iframe) in place,
   * and the chat follows the new main. No-op while the main is offline/held.
   */
  swapWithMain(secondaryLogin: string): void {
    const mainLogin = this.mainChannelLoginState();
    if (mainLogin === null) {
      return;
    }
    const main = this.channelsState().find((channel) => channel.login === mainLogin);
    if (main === undefined || main.liveStatus !== 'live') {
      return;
    }

    const secondaries = this.secondaryLoginsState();
    const index = secondaries.indexOf(secondaryLogin);
    if (index === -1) {
      return;
    }

    this.mainChannelLoginState.set(secondaryLogin);
    this.lockedMainLoginState.set(null); // the new main is live

    const next = [...secondaries];
    next[index] = mainLogin;
    this.secondaryLoginsState.set(next);

    this.activeStreamLoginState.set(null); // focus returns to the new main
    this.syncChats();
  }

  /**
   * Promotes a live channel to the main stream (FR-012/FR-013/FR-014/FR-015).
   *
   * Only live channels are promotable (FR-013); promoting the current main is a
   * no-op. Each promotion advances `requestSeq` so only the latest interaction
   * is applied (FR-016/CE08). The previous main returns to the tray
   * automatically because the tray always shows every followed channel except
   * the main (FR-015).
   */
  promote(candidateLogin: string): void {
    const candidate = this.channelsState().find((channel) => channel.login === candidateLogin);
    if (!candidate || candidate.liveStatus !== 'live') {
      return;
    }
    if (candidateLogin === this.mainChannelLoginState()) {
      return;
    }

    const seq = this.requestSeqState() + 1;
    this.requestSeqState.set(seq);
    this.applyLatestPromotion(candidateLogin, seq);
  }

  /**
   * Applies a promotion only while its sequence is still the latest request
   * (FR-016/CE08). Synchronous today, the guard keeps any future async work
   * from applying a stale selection.
   */
  private applyLatestPromotion(candidateLogin: string, seq: number): void {
    if (seq !== this.requestSeqState()) {
      return;
    }

    this.mainChannelLoginState.set(candidateLogin);
    // The newly promoted main is live, so any offline hold no longer applies.
    this.lockedMainLoginState.set(null);
    this.assignSecondaries();
    this.activeStreamLoginState.set(null);
    this.syncChats();
  }

  /**
   * Picks the initial main after a (re)load. A channel held offline keeps its
   * slot until it returns live; otherwise the first live channel is promoted
   * (FR-012/FR-013/FR-017).
   */
  private selectInitialMain(channels: Channel[]): void {
    const lockedLogin = this.lockedMainLoginState();
    const lockedChannel =
      lockedLogin !== null ? channels.find((channel) => channel.login === lockedLogin) : undefined;

    if (lockedChannel) {
      this.mainChannelLoginState.set(lockedLogin);
      if (lockedChannel.liveStatus === 'live') {
        this.lockedMainLoginState.set(null);
      }
    } else {
      this.lockedMainLoginState.set(null);
      this.mainChannelLoginState.set(
        channels.find((channel) => channel.liveStatus === 'live')?.login ?? null,
      );
    }

    this.assignSecondaries();
    this.activeStreamLoginState.set(null);
    this.syncChats();
  }

  /**
   * Reconciles freshly fetched channels into the current state without changing
   * which channel is main. Preserves `chatAvailability` (not part of the
   * following-list DTO) and drops channels the spectator unfollowed.
   */
  private applyReconciliation(fresh: Channel[]): void {
    const current = this.channelsState();
    const freshByLogin = new Map(fresh.map((channel) => [channel.login, channel]));
    const currentLogins = new Set(current.map((channel) => channel.login));

    const reconciled = current
      .filter((channel) => freshByLogin.has(channel.login))
      .map((channel) => {
        const incoming = freshByLogin.get(channel.login)!;
        return { ...incoming, chatAvailability: channel.chatAvailability };
      });

    for (const incoming of fresh) {
      if (!currentLogins.has(incoming.login)) {
        reconciled.push(incoming);
      }
    }

    this.channelsState.set(reconciled);
    this.handleMainLiveTransition();
    this.assignSecondaries();
    this.activeStreamLoginState.set(null);
    this.syncChats();
  }

  /** Applies CE01/FR-017 when a refresh reveals the main went (or returned) live. */
  private handleMainLiveTransition(): void {
    const mainLogin = this.mainChannelLoginState();
    if (mainLogin === null) {
      return;
    }

    const main = this.channelsState().find((channel) => channel.login === mainLogin);
    if (!main) {
      this.mainChannelLoginState.set(null);
      this.lockedMainLoginState.set(null);
      return;
    }

    if (main.liveStatus === 'offline' && this.lockedMainLoginState() === null) {
      // The main went offline during this refresh: hold its slot (FR-017/CE01).
      this.lockedMainLoginState.set(mainLogin);
    } else if (main.liveStatus === 'live' && this.lockedMainLoginState() === mainLogin) {
      // The main returned live: release the hold (FR-017).
      this.lockedMainLoginState.set(null);
    }
  }
}
