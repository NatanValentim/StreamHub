/**
 * Public-content business rule (Constituição II): serves hub content that needs
 * no user context, using the server-side app access token (FR-012).
 */
export function createCatalogService({ twitchClient }) {
  /** Returns currently live streams (top by viewership) without a user. */
  async function getPublicStreams() {
    const appToken = await twitchClient.getAppAccessToken();
    const streams = await twitchClient.getStreams(appToken);
    // The public `/streams` contract (001) excludes the channel category
    // (`gameName`), which only feeds the followed-channels header (005/FR-002).
    return streams.map((s) => ({
      userId: s.userId,
      login: s.login,
      title: s.title,
      viewerCount: s.viewerCount,
      thumbnailUrl: s.thumbnailUrl,
    }));
  }

  /** Returns the top games/categories without a user. */
  async function getPublicCategories() {
    const appToken = await twitchClient.getAppAccessToken();
    return twitchClient.getTopGames(appToken);
  }

  return { getPublicStreams, getPublicCategories };
}
