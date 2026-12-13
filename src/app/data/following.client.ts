import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { API_BASE_URL } from '../core/config/app-config';
import { mapFollowingDto, mapLiveStatusDto } from '../domain/mappers/channel.mapper';
import type { FollowingDto, LiveStatusDto } from '../domain/mappers/product-api.dto';
import type { Channel } from '../domain/models/channel';
import type { LiveStatusSnapshot } from '../domain/models/live-status';
import { apiUrl } from './api-url';

/**
 * Transport-only client for followed channels and live status
 * (contracts/product-api.md §3–4).
 */
@Injectable({ providedIn: 'root' })
export class FollowingClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** `GET /me/following` — the followed channels list (FR-004). */
  getFollowing(): Observable<Channel[]> {
    return this.http
      .get<FollowingDto>(apiUrl(this.baseUrl, '/me/following'))
      .pipe(map(mapFollowingDto));
  }

  /** `GET /channels/{login}/live` — fresh live status for one channel (FR-007). */
  getLiveStatus(login: string): Observable<LiveStatusSnapshot> {
    return this.http
      .get<LiveStatusDto>(apiUrl(this.baseUrl, `/channels/${encodeURIComponent(login)}/live`))
      .pipe(map((dto) => mapLiveStatusDto(dto)));
  }
}
