import { formatDate } from '@angular/common';
import { Component, LOCALE_ID, computed, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { Title } from '@angular/platform-browser';
import { ApodDetails } from './apod-details/apod-details';
import { ApodMedia } from './apod-media/apod-media';
import { ApodStore } from './apod-store';
import { DatePanel } from './date-panel/date-panel';

const SITE_NAME = 'NASA Space Photos';

@Component({
  imports: [
    ApodDetails,
    ApodMedia,
    DatePanel,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatToolbarModule,
  ],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(ApodStore);
  private readonly locale = inject(LOCALE_ID);
  private readonly title = inject(Title);

  /** Text for the polite live region. Errors are announced by their own alert instead. */
  protected readonly announcement = computed(() => {
    const date = this.store.displayedDate();
    const day = date ? formatDate(date, 'fullDate', this.locale) : null;
    if (this.store.isLoading()) {
      return day && this.store.selectedDate()
        ? `Loading the picture for ${day}…`
        : 'Loading the latest picture…';
    }
    const entry = this.store.value();
    if (this.store.error() || !entry) return '';
    return day ? `Showing ${entry.title}, ${day}.` : `Showing ${entry.title}.`;
  });

  constructor() {
    // Name the displayed entry in the browser tab.
    effect(() => {
      const entry = this.store.value();
      this.title.setTitle(entry ? `${entry.title} – ${SITE_NAME}` : SITE_NAME);
    });
  }
}
