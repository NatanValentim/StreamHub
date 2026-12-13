/**
 * Official Twitch embed URL builders (research.md R8 / FR-011 / FR-021).
 *
 * Twitch requires the hostname of the embedding page (`parent`) on every embed
 * URL; without a valid value the iframe refuses to load. URLs are built only
 * from the channel login and are sanitized by `safe-twitch-embed.pipe.ts`.
 */

/** Optional overrides for the official Twitch player embed. */
export interface TwitchPlayerOptions {
  /** When true, the player starts muted (FR-019). */
  muted?: boolean;
  /** Requested playback quality; secondary streams use 360p (FR-019). */
  quality?: 'default' | '360p';
}

/** Builds the official Twitch player embed URL (FR-011 / FR-019). */
export function twitchPlayerEmbedUrl(
  channelLogin: string,
  parent: string,
  options: TwitchPlayerOptions = {},
): string {
  const params = new URLSearchParams({ channel: channelLogin, parent });

  if (options.muted) {
    params.set('muted', 'true');
  }
  if (options.quality && options.quality !== 'default') {
    params.set('quality', options.quality);
  }

  return `https://player.twitch.tv/?${params.toString()}`;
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
