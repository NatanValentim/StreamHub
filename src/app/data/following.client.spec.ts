import { provideHttpClient, type HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  followingDtoFixture,
  liveStatusDtoFixture,
  offlineLiveStatusDtoFixture,
  rateLimitProblemFixture,
  TEST_API_BASE_URL,
  upstreamTimeoutProblemFixture,
} from '../../testing/msw-handlers';
import { API_BASE_URL } from '../core/config/app-config';
import type { Channel } from '../domain/models/channel';
import type { LiveStatusSnapshot } from '../domain/models/live-status';
import { FollowingClient } from './following.client';

describe('FollowingClient', () => {
  let client: FollowingClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: TEST_API_BASE_URL },
      ],
    });

    client = TestBed.inject(FollowingClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('GETs /me/following and maps DTOs to channels', () => {
    let channels: Channel[] | undefined;

    client.getFollowing().subscribe((value) => (channels = value));

    http.expectOne(`${TEST_API_BASE_URL}/me/following`).flush(followingDtoFixture);

    expect(channels).toHaveLength(3);
    expect(channels?.[0]).toEqual({
      login: 'shroud',
      displayName: 'shroud',
      thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
      liveStatus: 'live',
      title: 'Ranked',
      category: 'Just Chatting',
      viewerCount: 12345,
      chatAvailability: 'available',
    });
    expect(channels?.[2]).toEqual({
      login: 'ninja',
      displayName: 'Ninja',
      thumbnailUrl: null,
      liveStatus: 'offline',
      title: null,
      category: null,
      viewerCount: null,
      chatAvailability: 'available',
    });
  });

  it('GETs /channels/{login}/live and maps the live snapshot', () => {
    let snapshot: LiveStatusSnapshot | undefined;

    client.getLiveStatus('shroud').subscribe((value) => (snapshot = value));

    http.expectOne(`${TEST_API_BASE_URL}/channels/shroud/live`).flush(liveStatusDtoFixture);

    expect(snapshot).toEqual({
      login: 'shroud',
      liveStatus: 'live',
      title: 'Ranked',
      category: 'Just Chatting',
      viewerCount: 12345,
      thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
      chatAvailability: 'available',
    });
  });

  it('maps an offline live status', () => {
    let snapshot: LiveStatusSnapshot | undefined;

    client.getLiveStatus('ninja').subscribe((value) => (snapshot = value));

    http.expectOne(`${TEST_API_BASE_URL}/channels/ninja/live`).flush(offlineLiveStatusDtoFixture);

    expect(snapshot).toEqual({
      login: 'ninja',
      liveStatus: 'offline',
      title: null,
      category: null,
      viewerCount: null,
      thumbnailUrl: null,
      chatAvailability: 'unavailable',
    });
  });

  it('encodes the channel login in the live-status URL', () => {
    client.getLiveStatus('a b').subscribe();

    http.expectOne(`${TEST_API_BASE_URL}/channels/a%20b/live`).flush(liveStatusDtoFixture);
  });

  it.each([
    { status: 429, body: rateLimitProblemFixture },
    { status: 504, body: upstreamTimeoutProblemFixture },
  ])('surfaces a $status from ProductAPI', ({ status, body }) => {
    let error: HttpErrorResponse | undefined;

    client.getFollowing().subscribe({ error: (value: HttpErrorResponse) => (error = value) });

    http
      .expectOne(`${TEST_API_BASE_URL}/me/following`)
      .flush(body, { status, statusText: 'Error' });

    expect(error?.status).toBe(status);
  });
});
