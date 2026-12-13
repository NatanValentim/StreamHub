/**
 * Authenticated spectator (data-model.md → Session).
 *
 * `token` is persisted in `sessionStorage` only (R10) and is never rendered.
 */
export interface Session {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  token: string;
  /** ISO-8601 expiration instant; expired sessions force a new login (FR-003). */
  expiresAt: string;
}
