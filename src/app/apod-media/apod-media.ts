import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApodEntry } from '../apod-store';

/** An entry's image or embedded video, plus its download actions. */
@Component({
  selector: 'app-apod-media',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './apod-media.html',
  styleUrl: './apod-media.scss',
})
export class ApodMedia {
  private readonly sanitizer = inject(DomSanitizer);

  readonly entry = input.required<ApodEntry>();

  protected readonly isImage = computed(() => this.entry().media_type === 'image');
  protected readonly isVideo = computed(() => this.entry().media_type === 'video');

  /** A trusted embed URL for video entries, only when it uses https. */
  protected readonly videoUrl = computed<SafeResourceUrl | null>(() => {
    const { media_type, url } = this.entry();
    if (media_type !== 'video' || !url) return null;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:'
        ? this.sanitizer.bypassSecurityTrustResourceUrl(parsed.href)
        : null;
    } catch {
      return null;
    }
  });
}
