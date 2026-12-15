import { HarnessLoader, manualChangeDetection } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import {
  MatCalendarHarness,
  MatDatepickerInputHarness,
} from '@angular/material/datepicker/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { startOfLocalDay, toApodDate } from '../apod-date';
import { ApodStore } from '../apod-store';
import { DatePanel } from './date-panel';

@Component({
  imports: [DatePanel],
  template: `<app-date-panel mode="field" /><app-date-panel mode="calendar" />`,
})
class Host {}

const LATEST = '2026-12-11';

describe('DatePanel', () => {
  let fixture: ComponentFixture<Host>;
  let loader: HarnessLoader;
  let store: ApodStore;
  let http: HttpTestingController;

  /** Answer every outstanding /api/apod request with an entry for its date. */
  async function flushAll() {
    for (let round = 0; round < 5; round++) {
      TestBed.tick();
      await new Promise((resolve) => setTimeout(resolve));
      const requests = http.match((req) => req.url === '/api/apod');
      if (requests.length === 0) break;
      for (const req of requests) {
        req.flush({
          date: req.request.params.get('date') ?? LATEST,
          title: 't',
          explanation: 'e',
          media_type: 'image',
          url: 'https://apod.test/x.jpg',
        });
      }
    }
    await fixture.whenStable();
  }

  async function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNativeDateAdapter()],
    });
    store = TestBed.inject(ApodStore);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Host);
    loader = TestbedHarnessEnvironment.loader(fixture);
    await flushAll();
  }

  beforeEach(setup);

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  const calendar = () => loader.getHarness(MatCalendarHarness);
  const input = () => loader.getHarness(MatDatepickerInputHarness);

  it('shows the latest entry date in both controls after the initial load', async () => {
    const cal = await calendar();
    expect(await cal.getCurrentViewLabel()).toMatch(/DEC 2026/i);
    const selected = await cal.getCells({ selected: true });
    expect(selected.length).toBe(1);
    expect(await selected[0].getText()).toBe('11');
    expect(await (await input()).getValue()).toBe('12/11/2026');
  });

  it('limits both controls to 1995-06-16 through today', async () => {
    const field = await input();
    expect(await field.getMin()).toBe('1995-06-16');
    expect(await field.getMax()).toBe(toApodDate(startOfLocalDay()));

    store.select(new Date(1995, 5, 16));
    await flushAll();
    const cal = await calendar();
    expect(await cal.getCurrentViewLabel()).toMatch(/JUN 1995/i);
    const disabled = await Promise.all(
      (await cal.getCells({ disabled: true })).map((c) => c.getText()),
    );
    expect(disabled).toEqual(Array.from({ length: 15 }, (_, i) => String(i + 1)));
    expect(await (await cal.getCells({ text: '16' }))[0].isDisabled()).toBe(false);

    const today = startOfLocalDay();
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    store.select(today);
    await flushAll();
    if (tomorrow.getMonth() === today.getMonth()) {
      const [cell] = await (await calendar()).getCells({ text: String(tomorrow.getDate()) });
      expect(await cell.isDisabled()).toBe(true);
    }
  });

  it('keeps the calendar and the date field in sync', async () => {
    const cal = await calendar();
    await manualChangeDetection(() => cal.selectCell({ text: '5' }));
    await flushAll();
    expect(toApodDate(store.selectedDate()!)).toBe('2026-12-05');
    expect(await (await input()).getValue()).toBe('12/5/2026');

    const field = await input();
    await manualChangeDetection(async () => {
      await field.setValue('2/1/2017');
      await field.blur();
    });
    await flushAll();
    expect(toApodDate(store.selectedDate()!)).toBe('2017-02-01');
    expect(await (await calendar()).getCurrentViewLabel()).toMatch(/FEB 2017/i);
    const [selected] = await (await calendar()).getCells({ selected: true });
    expect(await selected.getText()).toBe('1');
  });

  it('shows return-to-latest only away from the latest entry, and it resets the selection', async () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('button.return')).toBeNull();

    const cal = await calendar();
    await manualChangeDetection(() => cal.selectCell({ text: '3' }));
    await flushAll();
    const button = host.querySelector<HTMLButtonElement>('button.return');
    expect(button).not.toBeNull();

    button!.click();
    await flushAll();
    expect(store.selectedDate()).toBeNull();
    expect(host.querySelector('button.return')).toBeNull();
    expect(await (await input()).getValue()).toBe('12/11/2026');
  });

  it('hints at the format and range, and explains invalid typed dates', async () => {
    const formField = await loader.getHarness(MatFormFieldHarness);
    expect(await formField.getTextHints()).toEqual(['MM/DD/YYYY, from 6/16/1995 to today']);

    const today = startOfLocalDay();
    const future = new Date(today.getFullYear() + 1, 0, 1);
    const cases: [string, RegExp][] = [
      ['not a date', /valid date/i],
      ['1/1/1990', /earliest date is June 16, 1995/i],
      [`1/1/${future.getFullYear()}`, /can't be in the future/i],
    ];
    for (const [text, message] of cases) {
      const field = await input();
      await manualChangeDetection(async () => {
        await field.setValue(text);
        await field.blur();
      });
      await flushAll();
      expect(await formField.getTextErrors(), text).toEqual([expect.stringMatching(message)]);
      // The error is tied to the input, and the displayed entry did not change.
      const el = await (await field.host()).getAttribute('aria-describedby');
      expect(el, text).toMatch(/mat-mdc-error/);
      expect(store.selectedDate(), text).toBeNull();
    }
  });

  it("accepts the latest entry's date when it is ahead of the visitor's today", async () => {
    // 10 pm Pacific on Dec 10 is already Dec 11 in US Eastern time, where NASA publishes.
    TestBed.resetTestingModule();
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 10, 22) });
    await setup();

    const field = await input();
    const formField = await loader.getHarness(MatFormFieldHarness);
    expect(await field.getValue()).toBe('12/11/2026');
    expect(await field.getMax()).toBe(LATEST);
    await manualChangeDetection(() => field.blur());
    await flushAll();
    expect(await formField.getTextErrors()).toEqual([]);
    expect(await formField.isControlValid()).toBe(true);

    // It can be picked again after moving away, but the day after it cannot.
    store.select(new Date(2026, 11, 5));
    await flushAll();
    const [next] = await (await calendar()).getCells({ text: '12' });
    expect(await next.isDisabled()).toBe(true);
    await manualChangeDetection(() => field.setValue('12/11/2026'));
    await flushAll();
    expect(toApodDate(store.selectedDate()!)).toBe(LATEST);
    await manualChangeDetection(async () => {
      await field.setValue('12/12/2026');
      await field.blur();
    });
    await flushAll();
    expect(await formField.getTextErrors()).toEqual([expect.stringMatching(/in the future/i)]);
    expect(toApodDate(store.selectedDate()!)).toBe(LATEST);
  });

  it('moves focus into the calendar after return-to-latest', async () => {
    const host = fixture.nativeElement as HTMLElement;
    const cal = await calendar();
    await manualChangeDetection(() => cal.selectCell({ text: '3' }));
    await flushAll();

    const button = host.querySelector<HTMLButtonElement>('button.return')!;
    button.focus();
    button.click();
    await flushAll();

    const calendarEl = host.querySelector('mat-calendar')!;
    expect(calendarEl.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });
});
