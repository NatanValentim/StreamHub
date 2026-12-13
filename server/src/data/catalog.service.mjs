/**
 * Public-content business rule (Constituição II): serves hub content that needs
 * no user context, using the server-side app access token (FR-012).
 */
export function createCatalogService({ twitchClient }) {
  /** Returns currently live streams (top by viewership) without a user. */
  async function getPublicStreams() {
    const appToken = await twitchClient.getAppAccessToken();
    return twitchClient.getStreams(appToken);
  }

  /** Returns the top games/categories without a user. */
  async function getPublicCategories() {
    const appToken = await twitchClient.getAppAccessToken();
    return twitchClient.getTopGames(appToken);
  }

  return { getPublicStreams, getPublicCategories };
}
