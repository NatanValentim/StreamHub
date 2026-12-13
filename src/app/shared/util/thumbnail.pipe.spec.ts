import { THUMBNAIL_PLACEHOLDER, ThumbnailPipe } from './thumbnail.pipe';

describe('ThumbnailPipe', () => {
  const pipe = new ThumbnailPipe();

  it('keeps a valid https thumbnail', () => {
    const url = 'https://static-cdn.test/shroud.jpg';

    expect(pipe.transform(url)).toBe(url);
  });

  it('keeps a valid http thumbnail', () => {
    const url = 'http://static-cdn.test/shroud.jpg';

    expect(pipe.transform(url)).toBe(url);
  });

  it('substitutes {width}/{height} with 160×90 by default (FR-010)', () => {
    const template =
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_shroud-{width}x{height}.jpg';

    expect(pipe.transform(template)).toBe(
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_shroud-160x90.jpg',
    );
  });

  it('accepts custom dimensions (FR-010)', () => {
    const template =
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_shroud-{width}x{height}.jpg';

    expect(pipe.transform(template, 320, 180)).toBe(
      'https://static-cdn.jtvnw.net/previews-ttv/live_user_shroud-320x180.jpg',
    );
  });

  it('leaves an already-resolved URL unchanged', () => {
    const url = 'https://static-cdn.test/shroud.jpg';

    expect(pipe.transform(url)).toBe(url);
  });

  it('returns the placeholder for null, empty or invalid values', () => {
    expect(pipe.transform(null)).toBe(THUMBNAIL_PLACEHOLDER);
    expect(pipe.transform(undefined)).toBe(THUMBNAIL_PLACEHOLDER);
    expect(pipe.transform('')).toBe(THUMBNAIL_PLACEHOLDER);
    expect(pipe.transform('javascript:alert(1)')).toBe(THUMBNAIL_PLACEHOLDER);
  });

  it('exposes an inline SVG placeholder (no extra request)', () => {
    expect(THUMBNAIL_PLACEHOLDER.startsWith('data:image/svg+xml')).toBe(true);
  });
});
