export const environment = {
  production: false,
  // Base URL of the ProductAPI (R1) for local development — the co-located
  // BFF under `server/` (see server/README.md). Must match CORS_ORIGIN there.
  apiBaseUrl: 'http://localhost:3000',
  // Tray auto-refresh interval in milliseconds (FR-007). Default 120000 (2 min).
  refreshIntervalMs: 120000,
  // Public Twitch application id (safe to ship to the browser). The matching
  // Client Secret MUST stay server-side in the ProductAPI (research.md R1).
  twitchClientId: '0akvl978yor5r2oll2xupwm7grznj1',
};
