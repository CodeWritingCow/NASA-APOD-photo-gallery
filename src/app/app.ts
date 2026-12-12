import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ApodDetails } from './apod-details/apod-details';
import { ApodMedia } from './apod-media/apod-media';
import { ApodStore } from './apod-store';
import { DatePanel } from './date-panel/date-panel';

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
}
