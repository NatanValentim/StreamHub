/**
 * Twitch Interactive Frame (embed) helpers (research.md R7 / FR-001/FR-004/
 * FR-010/FR-011/FR-016).
 *
 * The stream player is created with the official Twitch embed SDK
 * (`Twitch.Embed`), whose script `https://player.twitch.tv/js/embed/v1.js` is
 * loaded once. This exposes the JavaScript API to mute and change quality
 * **without re-embedding** the player — unlike a plain iframe URL, where any
 * change to `muted` would reload the stream (violating FR-016).
 */

/** Minimal surface of the Twitch Interactive Frame `Player` (FR-010/FR-016). */
export interface TwitchEmbedPlayer {
  setMuted(muted: boolean): void;
  setQuality(quality: string): void;
  getMuted(): boolean;
  addEventListener(event: string, callback: () => void): void;
}

/** Minimal surface of the Twitch Interactive Frame `Embed` (FR-001). */
export interface TwitchEmbed {
  getPlayer(): TwitchEmbedPlayer;
  addEventListener(event: string, callback: () => void): void;
}

/** Options accepted by `createTwitchEmbedPlayer` (FR-001/FR-019). */
export interface TwitchEmbedOptions {
  channel: string;
  muted?: boolean;
  parent?: string;
}

/** Constructor options passed to `window.Twitch.Embed` (FR-001). */
interface TwitchEmbedConstructorOptions {
  channel: string;
  width: string;
  height: string;
  layout: 'video';
  autoplay: boolean;
  muted: boolean;
  parent: string;
}

/** Twitch global namespace installed by the embed script (subset used here). */
interface TwitchStatic {
  Embed: new (containerId: string, options: TwitchEmbedConstructorOptions) => TwitchEmbed;
  Player: { READY: string };
}

declare global {
  interface Window {
    Twitch?: TwitchStatic;
  }
}

const TWITCH_EMBED_SCRIPT_URL = 'https://player.twitch.tv/js/embed/v1.js';

let embedScriptPromise: Promise<void> | null = null;

/** Loads the official embed script exactly once (guard on `window.Twitch`). */
export function loadTwitchEmbedScript(): Promise<void> {
  if (typeof window === 'undefined' || window.Twitch) {
    return Promise.resolve();
  }
  if (!embedScriptPromise) {
    embedScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TWITCH_EMBED_SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        embedScriptPromise = null;
        reject(new Error('Falha ao carregar o player da Twitch.'));
      };
      document.head.appendChild(script);
    });
  }
  return embedScriptPromise;
}

/**
 * Instantiates an Interactive Frame player inside `containerId` (FR-001/FR-004).
 * Returns the `Twitch.Embed` handle (exposes `getPlayer()` and `addEventListener`),
 * or `null` when the SDK is unavailable (e.g. script not yet loaded).
 */
export function createTwitchEmbedPlayer(
  containerId: string,
  options: TwitchEmbedOptions,
): TwitchEmbed | null {
  if (typeof window === 'undefined' || !window.Twitch) {
    return null;
  }

  return new window.Twitch.Embed(containerId, {
    channel: options.channel,
    width: '100%',
    height: '100%',
    layout: 'video',
    autoplay: true,
    muted: options.muted ?? false,
    parent: options.parent ?? twitchEmbedParent(),
  });
}

/** Builds the official Twitch chat embed URL for a channel (FR-021). */
export function twitchChatEmbedUrl(channelLogin: string, parent: string): string {
  const params = new URLSearchParams({ parent, darkpopout: 'true' });

  return `https://www.twitch.tv/embed/${encodeURIComponent(channelLogin)}/chat?${params.toString()}`;
}

/** Resolves the Twitch embed `parent` from the browser hostname. */
export function twitchEmbedParent(): string {
  if (typeof window === 'undefined') {
    return 'localhost';
  }

  return window.location.hostname || 'localhost';
}
