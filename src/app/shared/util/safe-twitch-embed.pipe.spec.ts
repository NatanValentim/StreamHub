import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { SafeTwitchEmbedPipe } from './safe-twitch-embed.pipe';

describe('SafeTwitchEmbedPipe', () => {
  let pipe: SafeTwitchEmbedPipe;
  let sanitizer: DomSanitizer;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    sanitizer = TestBed.inject(DomSanitizer);
    pipe = TestBed.runInInjectionContext(() => new SafeTwitchEmbedPipe());
  });

  it('trusts an official embed URL', () => {
    const url = 'https://player.twitch.tv/?channel=shroud&parent=streamhub.test';

    expect(pipe.transform(url)).toEqual(sanitizer.bypassSecurityTrustResourceUrl(url));
  });

  it('returns null for an absent URL', () => {
    expect(pipe.transform(null)).toBeNull();
    expect(pipe.transform(undefined)).toBeNull();
    expect(pipe.transform('')).toBeNull();
  });
});
