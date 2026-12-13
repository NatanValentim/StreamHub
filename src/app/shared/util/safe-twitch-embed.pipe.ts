import { inject, Pipe, type PipeTransform } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';

/**
 * Trusts a Twitch embed URL for use in an iframe. Embed hosts are static and
 * come from the official Twitch player/chat URLs, never from user input
 * (R8 / FR-011 / FR-021).
 */
@Pipe({ name: 'safeTwitchEmbed' })
export class SafeTwitchEmbedPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(url: string | null | undefined): SafeResourceUrl | null {
    if (!url) {
      return null;
    }

    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }
}
