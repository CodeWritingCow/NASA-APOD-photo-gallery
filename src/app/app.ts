import { Component, effect, inject } from '@angular/core';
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
  private readonly title = inject(Title);

  constructor() {
    // Name the displayed entry in the browser tab.
    effect(() => {
      const entry = this.store.value();
      this.title.setTitle(entry ? `${entry.title} – ${SITE_NAME}` : SITE_NAME);
    });
  }
}
