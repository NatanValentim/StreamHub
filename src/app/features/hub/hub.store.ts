import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, timer, type Subscription } from 'rxjs';
import { ChatClient } from '../../data/chat.client';
import { FollowingClient } from '../../data/following.client';
import { REFRESH_INTERVAL_MS } from '../../core/config/app-config';
import type { AppError } from '../../core/errors/app-error';
import { toAppError } from '../../core/http/error.interceptor';
import { NotificationService } from '../../core/http/notification.service';
import type { Channel } from '../../domain/models/channel';
import type { ChatAvailability } from '../../domain/models/chat-availability';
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
  /** Single chat panel that follows the main stream (FR-022/FR-023). */
  private readonly chatState = signal<ChatState | null>(null);
  /** Logins with the OverLayer disabled (clickable); absence means active (FR-006). */
  private readonly overlayDisabledState = signal<Set<string>>(new Set());
  /** Explicit mute overrides per login; absence means the role default (FR-011). */
  private readonly mutedOverridesState = signal<Map<string, boolean>>(new Map());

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
  /** The single chat panel state that follows the main stream (FR-022/FR-023). */
  readonly chat = this.chatState.asReadonly();
  /** Logins with the OverLayer disabled (clickable); absence means active (FR-006). */
  readonly overlayDisabled = this.overlayDisabledState.asReadonly();
  /** Explicit mute overrides per login; absence means the role default (FR-011). */
  readonly mutedOverrides = this.mutedOverridesState.asReadonly();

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

  /** The chat panel always follows the single main channel (FR-022). */
  readonly chatChannel = computed<Channel | null>(() => this.mainChannel());

  /** Chat availability of the current main (FR-024); unavailable while absent. */
  readonly chatAvailability = computed<ChatAvailability>(
    () => this.chatState()?.availability ?? 'unavailable',
  );

  /** Load failure of the current chat panel, if any (FR-025/CE10). */
  readonly chatError = computed<AppError | null>(() => this.chatState()?.loadError ?? null);

  /** Effective OverLayer state of the current main (active when no main — FR-006). */
  readonly mainOverlayActive = computed<boolean>(() => {
    const main = this.mainChannel();
    return main === null ? true : this.overlayActive(main.login);
  });

  /** Effective muted state of the current main (unmuted by default — FR-011). */
  readonly mainMuted = computed<boolean>(() => {
    const main = this.mainChannel();
    return main === null ? false : this.effectiveMuted(main.login, 'main');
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
   * Points the single chat panel at the current main channel and resets its
   * error (FR-022/FR-023). A promotion therefore never leaves a stale panel.
   * The authoritative availability is then re-fetched via {@link loadChat}.
   */
  private syncChat(): void {
    const main = this.mainChannel();
    if (main === null) {
      this.chatState.set(null);
      return;
    }

    this.chatState.set({
      channelLogin: main.login,
      availability: main.chatAvailability,
      loadError: null,
    });
    this.loadChat(main.login);
  }

  /**
   * Fetches the authoritative chat availability for a channel and updates the
   * single chat panel (FR-024). A failure marks the panel retriable
   * (FR-025/CE10). Results are dropped when the main has since changed, keeping
   * the "one panel follows the latest main" invariant (FR-023/CE11).
   */
  private loadChat(login: string): void {
    this.chatClient.getChatInfo(login).subscribe({
      next: (availability) => {
        if (this.mainChannelLoginState() === login) {
          this.chatState.set({ channelLogin: login, availability, loadError: null });
        }
      },
      error: (error: unknown) => {
        if (this.mainChannelLoginState() === login) {
          this.chatState.set({
            channelLogin: login,
            availability: 'unavailable',
            loadError: toAppError(error),
          });
        }
      },
    });
  }

  /** Retries the chat availability fetch after a failure (FR-025/CE10). */
  retryChat(): void {
    const main = this.mainChannel();
    if (main !== null) {
      this.loadChat(main.login);
    }
  }

  /** True while a channel's OverLayer blocks clicks (default active — FR-006). */
  overlayActive(login: string): boolean {
    return !this.overlayDisabledState().has(login);
  }

  /** Toggles the click-blocking OverLayer for a channel (FR-006/FR-009). */
  toggleOverlay(login: string): void {
    this.overlayDisabledState.update((disabled) => {
      const next = new Set(disabled);
      if (next.has(login)) {
        next.delete(login);
      } else {
        next.add(login);
      }
      return next;
    });
  }

  /** Resolves the current slot of a login (main or secondary). */
  private roleFor(login: string): 'main' | 'secondary' {
    return login === this.mainChannelLoginState() ? 'main' : 'secondary';
  }

  /** Effective muted for a channel: explicit override, else role default (FR-011). */
  effectiveMuted(login: string, role: 'main' | 'secondary'): boolean {
    return this.mutedOverridesState().get(login) ?? role === 'secondary';
  }

  /** Toggles the mute for a channel and records the override (FR-010/FR-011). */
  toggleMute(login: string): void {
    const role = this.roleFor(login);
    const next = !this.effectiveMuted(login, role);
    this.mutedOverridesState.update((overrides) => {
      const copy = new Map(overrides);
      copy.set(login, next);
      return copy;
    });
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

    this.syncChat();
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
    this.syncChat();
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
    this.syncChat();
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
    this.syncChat();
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
