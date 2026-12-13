/**
 * Chat-availability business rule (Constituição II): maps the Twitch chat
 * settings into the `ChatInfo.availability` enum (FR-011):
 * `available | disabled | unavailable`.
 */
export function createChatService({ twitchClient }) {
  async function getChatInfo(session, login) {
    try {
      const users = await twitchClient.getUsersByLogin(session.twitchAccessToken, [login]);
      if (users.length === 0) {
        return { login, availability: 'unavailable' };
      }

      const settings = await twitchClient.getChatSettings(session.twitchAccessToken, users[0].id);
      return { login, availability: settings ? 'available' : 'disabled' };
    } catch (error) {
      if (error.status === 400 || error.status === 404) {
        return { login, availability: 'disabled' };
      }
      return { login, availability: 'unavailable' };
    }
  }

  return { getChatInfo };
}
