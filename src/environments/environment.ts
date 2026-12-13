export const environment = {
  production: true,
  // Base URL of the ProductAPI (R1). Overridden per deployment.
  apiBaseUrl: 'https://productapi.example.com',
  // Tray auto-refresh interval in milliseconds (FR-007). Default 120000 (2 min).
  refreshIntervalMs: 120000,
  // Public Twitch application id (safe to ship to the browser). The matching
  // Client Secret MUST stay server-side in the ProductAPI (research.md R1).
  twitchClientId: '0akvl978yor5r2oll2xupwm7grznj1',
};
