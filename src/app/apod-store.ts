import { HttpErrorResponse, httpResource } from '@angular/common/http';
import { Injectable, computed, effect, signal } from '@angular/core';
import { isSameLocalDay, parseApodDate, toApodDate } from './apod-date';

/** One APOD entry, as normalized by the server's `/api/apod` proxy. Text fields are plain text. */
export interface ApodEntry {
  date: string;
  title: string;
  explanation: string;
  media_type: 'image' | 'video' | string;
  /** The image or video itself. */
  url?: string;
  /** Full-resolution image, when NASA has a real one. */
  hdurl?: string;
  /** How a video URL plays: `embed` (a player page, framed) or `file` (a video file). */
  video_kind?: 'embed' | 'file' | string;
  /** Still image shown before a `file` video plays. */
  poster?: string;
  credit?: string;
  /** Description of the image for screen readers. */
  alt?: string;
  /** NASA's article page for the entry. */
  permalink?: string;
}

export type ApodErrorKind = 'rate_limited' | 'unavailable' | 'network';

export interface ApodError {
  kind: ApodErrorKind;
  message: string;
}

const ERROR_MESSAGES: Record<ApodErrorKind, string> = {
  rate_limited: 'Too many requests have been made to NASA. Please try again later.',
  unavailable: 'NASA has no picture for this date. Please pick another day.',
  network: 'NASA could not be reached. Please try again in a moment.',
};

function statusOf(err: unknown): number | undefined {
  if (err instanceof HttpErrorResponse) return err.status;
  const cause = (err as { cause?: unknown } | undefined)?.cause;
  return cause instanceof HttpErrorResponse ? cause.status : undefined;
}

/** Map a failed request to the kind of error shown to the visitor. */
export function toApodError(err: unknown): ApodError {
  const status = statusOf(err);
  const kind: ApodErrorKind =
    status === 429 ? 'rate_limited' : status === 400 || status === 404 ? 'unavailable' : 'network';
  return { kind, message: ERROR_MESSAGES[kind] };
}

/**
 * State for the APOD viewer: which date is selected and the entry for it.
 * A `null` selection means "NASA's latest entry", requested without a date.
 */
@Injectable({ providedIn: 'root' })
export class ApodStore {
  readonly selectedDate = signal<Date | null>(null);

  /** The entry for the selection. A new selection cancels any request in flight. */
  readonly entry = httpResource<ApodEntry>(() => {
    const date = this.selectedDate();
    return date ? { url: '/api/apod', params: { date: toApodDate(date) } } : { url: '/api/apod' };
  });

  private readonly latest = signal<Date | null>(null);

  /** Date of NASA's latest entry, once it has been loaded. */
  readonly latestDate = this.latest.asReadonly();

  /** The date the controls should show: the selection, or the latest entry's date. */
  readonly displayedDate = computed(() => this.selectedDate() ?? this.latestDate());

  /** True while the latest entry is selected, directly or by picking its date. */
  readonly isLatest = computed(() => {
    const selected = this.selectedDate();
    return selected === null || isSameLocalDay(selected, this.latestDate());
  });

  readonly isLoading = computed(() => this.entry.isLoading());

  readonly error = computed<ApodError | null>(() => {
    const err = this.entry.error();
    return err ? toApodError(err) : null;
  });

  /** The loaded entry, or null while loading or after an error. */
  readonly value = computed<ApodEntry | null>(() =>
    this.entry.hasValue() ? this.entry.value() : null,
  );

  constructor() {
    // Learn the latest entry's date from the first no-date response.
    effect(() => {
      const entry = this.value();
      if (this.selectedDate() === null && entry) {
        const date = parseApodDate(entry.date);
        if (date) this.latest.set(date);
      }
    });
  }

  /** Select a calendar date. */
  select(date: Date): void {
    this.selectedDate.set(date);
  }

  /** Go back to NASA's latest entry. */
  showLatest(): void {
    this.selectedDate.set(null);
  }
}
