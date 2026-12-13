/**
 * Origin of a tray refresh (FR-007 / FR-010): initial load, the configured
 * interval tick, or a user-triggered retry.
 */
export type RefreshTrigger = 'manual' | 'interval' | 'initial';
