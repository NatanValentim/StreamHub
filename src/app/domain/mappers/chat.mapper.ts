import type { ChatAvailability } from '../models/chat-availability';
import type { ChatInfoDto } from './product-api.dto';

/** Maps `GET /channels/{login}/chat` to the chat availability (FR-024). */
export function mapChatInfoDto(dto: ChatInfoDto): ChatAvailability {
  return dto.availability;
}
