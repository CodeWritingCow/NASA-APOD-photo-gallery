import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { ApodEntry } from '../apod-store';

/** An entry's title, date, explanation and (when present) copyright. */
@Component({
  selector: 'app-apod-details',
  imports: [DatePipe, MatDividerModule],
  templateUrl: './apod-details.html',
  styleUrl: './apod-details.scss',
})
export class ApodDetails {
  readonly entry = input.required<ApodEntry>();
  readonly date = input<Date | null>(null);

  /** NASA's copyright values often carry stray line breaks and spaces. */
  protected readonly copyright = computed(
    () => this.entry().copyright?.replace(/\s+/g, ' ').trim() || null,
  );
}
