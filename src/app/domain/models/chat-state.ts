import type { AppError } from '../../core/errors/app-error';
import type { ChatAvailability } from './chat-availability';

/**
 * State of the single chat panel that follows the main stream
 * (FR-022 / FR-023 / SC-005).
 */
export interface ChatState {
  /** Always equals the current main channel login (FR-022). */
  channelLogin: string;
  availability: ChatAvailability;
  /** Populated on failure so the UI can offer "tentar novamente" (FR-025). */
  loadError: AppError | null;
}
