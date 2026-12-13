import { provideHttpClient, type HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  chatInfoDtoFixture,
  disabledChatInfoDtoFixture,
  rateLimitProblemFixture,
  TEST_API_BASE_URL,
} from '../../testing/msw-handlers';
import { API_BASE_URL } from '../core/config/app-config';
import type { ChatAvailability } from '../domain/models/chat-availability';
import { ChatClient } from './chat.client';

describe('ChatClient', () => {
  let client: ChatClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: TEST_API_BASE_URL },
      ],
    });

    client = TestBed.inject(ChatClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('GETs /channels/{login}/chat and maps availability', () => {
    let availability: ChatAvailability | undefined;

    client.getChatInfo('shroud').subscribe((value) => (availability = value));

    http.expectOne(`${TEST_API_BASE_URL}/channels/shroud/chat`).flush(chatInfoDtoFixture);

    expect(availability).toBe('available');
  });

  it('maps a disabled chat', () => {
    let availability: ChatAvailability | undefined;

    client.getChatInfo('ninja').subscribe((value) => (availability = value));

    http.expectOne(`${TEST_API_BASE_URL}/channels/ninja/chat`).flush(disabledChatInfoDtoFixture);

    expect(availability).toBe('disabled');
  });

  it('surfaces a 429 from ProductAPI', () => {
    let error: HttpErrorResponse | undefined;

    client
      .getChatInfo('shroud')
      .subscribe({ error: (value: HttpErrorResponse) => (error = value) });

    http
      .expectOne(`${TEST_API_BASE_URL}/channels/shroud/chat`)
      .flush(rateLimitProblemFixture, { status: 429, statusText: 'Too Many Requests' });

    expect(error?.status).toBe(429);
  });
});
