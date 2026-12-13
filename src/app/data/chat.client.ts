import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { API_BASE_URL } from '../core/config/app-config';
import { mapChatInfoDto } from '../domain/mappers/chat.mapper';
import type { ChatInfoDto } from '../domain/mappers/product-api.dto';
import type { ChatAvailability } from '../domain/models/chat-availability';
import { apiUrl } from './api-url';

/**
 * Transport-only client for chat availability
 * (contracts/product-api.md §5).
 */
@Injectable({ providedIn: 'root' })
export class ChatClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** `GET /channels/{login}/chat` — whether the panel can be embedded (FR-024). */
  getChatInfo(login: string): Observable<ChatAvailability> {
    return this.http
      .get<ChatInfoDto>(apiUrl(this.baseUrl, `/channels/${encodeURIComponent(login)}/chat`))
      .pipe(map(mapChatInfoDto));
  }
}
