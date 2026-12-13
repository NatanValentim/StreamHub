import { TestBed } from '@angular/core/testing';
import type { AppError } from '../../../core/errors/app-error';
import type { Channel } from '../../../domain/models/channel';
import type { ChatAvailability } from '../../../domain/models/chat-availability';
import { LiveChatComponent } from './live-chat.component';

const liveChannel: Channel = {
  login: 'shroud',
  displayName: 'shroud',
  thumbnailUrl: 'https://static-cdn.test/shroud.jpg',
  liveStatus: 'live',
  title: 'Ranked',
  viewerCount: 12345,
  chatAvailability: 'available',
};

const otherLiveChannel: Channel = {
  login: 'gaules',
  displayName: 'Gaules',
  thumbnailUrl: 'https://static-cdn.test/gaules.jpg',
  liveStatus: 'live',
  title: 'CS2 — Major',
  viewerCount: 54321,
  chatAvailability: 'available',
};

const loadError: AppError = {
  code: 'UPSTREAM_TIMEOUT',
  message: 'Não foi possível carregar o chat. Tente novamente.',
  severity: 'error',
  retriable: true,
  httpStatus: 504,
};

describe('LiveChatComponent', () => {
  function create(
    channel: Channel | null,
    availability: ChatAvailability = 'available',
    error: AppError | null = null,
  ) {
    TestBed.configureTestingModule({ imports: [LiveChatComponent] });
    const fixture = TestBed.createComponent(LiveChatComponent);
    fixture.componentRef.setInput('channel', channel);
    fixture.componentRef.setInput('availability', availability);
    fixture.componentRef.setInput('error', error);
    fixture.detectChanges();
    return fixture;
  }

  function text(fixture: ReturnType<typeof create>): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('renders a single chat iframe for an available channel (FR-021/FR-022)', () => {
    const fixture = create(liveChannel);

    const iframes = fixture.nativeElement.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toContain('twitch.tv');
    expect(iframes[0].getAttribute('src')).toContain('shroud');
    expect(iframes[0].getAttribute('title')).toContain('shroud');
  });

  it('follows the main channel by rebuilding the single iframe on switch (FR-022/FR-023)', () => {
    const fixture = create(liveChannel);

    fixture.componentRef.setInput('channel', otherLiveChannel);
    fixture.detectChanges();

    const iframes = fixture.nativeElement.querySelectorAll('iframe');
    expect(iframes).toHaveLength(1);
    expect(iframes[0].getAttribute('src')).toContain('gaules');
  });

  it('never duplicates the chat panel on a rapid channel switch (FR-023/CE11)', () => {
    const fixture = create(liveChannel);

    fixture.componentRef.setInput('channel', otherLiveChannel);
    fixture.componentRef.setInput('channel', liveChannel);
    fixture.componentRef.setInput('channel', otherLiveChannel);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('renders the empty state when the chat is disabled (FR-024/CE09)', () => {
    const fixture = create(liveChannel, 'disabled');

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Chat indisponível');
    expect(text(fixture)).toContain('desativado');
  });

  it('renders the empty state when the chat is unavailable (FR-024/CE09)', () => {
    const fixture = create(liveChannel, 'unavailable');

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Chat indisponível');
  });

  it('renders the error state with a retry action and emits retry (FR-025/CE10)', () => {
    const fixture = create(liveChannel, 'available', loadError);
    const onRetry = jest.fn();
    fixture.componentInstance.retry.subscribe(onRetry);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Tentar novamente');

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders guidance when there is no main channel', () => {
    const fixture = create(null);

    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(text(fixture)).toContain('Selecione uma transmissão');
  });

  it('renders a single full-height chat frame for an available channel (FR-011/FR-012)', () => {
    const fixture = create(liveChannel);

    const frame = fixture.nativeElement.querySelector('iframe.live-chat-frame');
    expect(frame).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('iframe')).toHaveLength(1);
  });
});
