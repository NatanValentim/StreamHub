import { Pipe, type PipeTransform } from '@angular/core';

/**
 * Inline SVG shown when a channel has no thumbnail or its URL is invalid
 * (FR-008 / CE05). Keeping it inline avoids an extra network request.
 */
export const THUMBNAIL_PLACEHOLDER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" role="img" aria-label="Sem prévia disponível">
    <rect width="320" height="180" fill="#161a33"/>
    <circle cx="160" cy="90" r="38" fill="#6c3bf4" opacity="0.28"/>
    <polygon points="148,70 148,110 184,90" fill="#e7e9f5"/>
    <text x="160" y="150" fill="#8f95bd" font-family="sans-serif" font-size="12" text-anchor="middle">SEM PRÉVIA</text>
  </svg>`,
)}`;

/**
 * Returns a usable thumbnail URL or the placeholder. Protocols other than
 * http(s) are rejected so a bad payload cannot produce a broken image
 * (FR-008 / CE05).
 */
@Pipe({ name: 'thumbnail' })
export class ThumbnailPipe implements PipeTransform {
  /**
   * Resolves `{width}`/`{height}` placeholders of the Twitch thumbnail
   * template (FR-010), defaulting to 160×90 (smallest 16:9 size ≥ 88×50).
   */
  transform(value: string | null | undefined, width = 160, height = 90): string {
    if (!value) {
      return THUMBNAIL_PLACEHOLDER;
    }

    try {
      const parsed = new URL(value, 'https://streamhub.local');

      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return THUMBNAIL_PLACEHOLDER;
      }

      return value
        .replace(/\{width\}/g, String(width))
        .replace(/\{height\}/g, String(height));
    } catch {
      return THUMBNAIL_PLACEHOLDER;
    }
  }
}
