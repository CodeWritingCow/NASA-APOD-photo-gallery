import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCalendar, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { FIRST_APOD_DATE, startOfLocalDay } from '../apod-date';
import { ApodStore } from '../apod-store';

/**
 * Date selection bound to the shared ApodStore, so every instance stays in sync.
 * - `field`: a compact date-picker input.
 * - `calendar`: an inline calendar with the return-to-latest control.
 */
@Component({
  selector: 'app-date-panel',
  imports: [
    DatePipe,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  templateUrl: './date-panel.html',
  styleUrl: './date-panel.scss',
})
export class DatePanel {
  protected readonly store = inject(ApodStore);

  readonly mode = input<'field' | 'calendar'>('calendar');

  protected readonly minDate = FIRST_APOD_DATE;
  protected readonly maxDate = startOfLocalDay();

  private readonly calendar = viewChild<MatCalendar<Date>>(MatCalendar);

  /** The date field's value; its validators report unparseable and out-of-range text. */
  protected readonly dateControl = new FormControl<Date | null>(null);

  constructor() {
    // Keep the calendar's visible month on the displayed date when it changes elsewhere.
    effect(() => {
      const date = this.store.displayedDate();
      const calendar = this.calendar();
      if (date && calendar) calendar.activeDate = date;
    });
    // Show the displayed date in the field whenever it changes.
    effect(() => {
      const date = this.store.displayedDate();
      this.dateControl.setValue(date, { emitEvent: false });
    });
  }

  protected pick(date: Date | null): void {
    if (date && date >= this.minDate && date <= this.maxDate) this.store.select(date);
  }
}
