/**
 * Followed-channels business rule (Constituição II): combines the followed
 * list with live-stream data into the `Channel` domain shape (FR-009).
 */
export function createFollowingService({ twitchClient }) {
  async function getFollowing(session) {
    const followed = await twitchClient.getFollowedChannels(
      session.twitchAccessToken,
      session.userId,
    );
    if (followed.length === 0) {
      return [];
    }

    const streams = await twitchClient.getStreams(session.twitchAccessToken, {
      userIds: followed.map((c) => c.id),
    });
    const streamByUserId = new Map(streams.map((s) => [s.userId, s]));

    return followed.map((channel) => {
      const stream = streamByUserId.get(channel.id);
      return {
        login: channel.login,
        displayName: channel.displayName,
        thumbnailUrl: stream?.thumbnailUrl ?? null,
        isLive: Boolean(stream),
        title: stream?.title ?? null,
        viewerCount: stream?.viewerCount ?? null,
        category: stream?.gameName ?? null,
      };
    });
  }

  return { getFollowing };
}
