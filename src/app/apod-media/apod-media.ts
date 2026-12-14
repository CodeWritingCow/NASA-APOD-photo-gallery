import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApodEntry } from '../apod-store';

/** An entry's image or video (framed player or native file player), plus its download actions. */
@Component({
  selector: 'app-apod-media',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './apod-media.html',
  styleUrl: './apod-media.scss',
})
export class ApodMedia {
  private static nextId = 0;
  private readonly sanitizer = inject(DomSanitizer);

  /** Id of the hidden explanation that describes a video player. */
  protected readonly descriptionId = `apod-media-description-${ApodMedia.nextId++}`;

  readonly entry = input.required<ApodEntry>();

  protected readonly isImage = computed(() => this.entry().media_type === 'image');
  protected readonly isVideo = computed(() => this.entry().media_type === 'video');

  /** The entry's URL when it is a valid https URL, normalized; otherwise null. */
  private static httpsUrl(value: string | undefined): string | null {
    if (!value) return null;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' ? parsed.href : null;
    } catch {
      return null;
    }
  }

  /** A trusted embed URL for `embed` videos, only when it uses https. */
  protected readonly embedUrl = computed<SafeResourceUrl | null>(() => {
    const { media_type, video_kind, url } = this.entry();
    if (media_type !== 'video' || video_kind !== 'embed') return null;
    const src = ApodMedia.httpsUrl(url);
    return src ? this.sanitizer.bypassSecurityTrustResourceUrl(src) : null;
  });

  /**
   * The source and optional poster for `file` videos, only when the source
   * uses https. These bind as ordinary URLs, so no trust bypass is needed.
   */
  protected readonly videoFile = computed<{ src: string; poster: string | null } | null>(() => {
    const { media_type, video_kind, url, poster } = this.entry();
    if (media_type !== 'video' || video_kind !== 'file') return null;
    const src = ApodMedia.httpsUrl(url);
    return src ? { src, poster: ApodMedia.httpsUrl(poster) } : null;
  });
}
