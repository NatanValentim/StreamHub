/**
 * Live-status business rule (Constituição II): maps the Twitch stream state to
 * the `LiveStatus` domain shape (FR-010).
 */
export function createLiveService({ twitchClient }) {
  async function getLiveStatus(session, login) {
    const streams = await twitchClient.getStreams(session.twitchAccessToken, { logins: [login] });
    const stream = streams[0];

    if (!stream) {
      return {
        login,
        isLive: false,
        title: null,
        viewerCount: null,
        thumbnailUrl: null,
        category: null,
      };
    }

    return {
      login,
      isLive: true,
      title: stream.title,
      viewerCount: stream.viewerCount,
      thumbnailUrl: stream.thumbnailUrl,
      category: stream.gameName,
    };
  }

  return { getLiveStatus };
}
