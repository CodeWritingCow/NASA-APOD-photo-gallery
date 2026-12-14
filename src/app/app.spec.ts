import { manualChangeDetection } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatCalendarHarness } from '@angular/material/datepicker/testing';
import { Title } from '@angular/platform-browser';
import { App } from './app';
import { expectNoA11yViolations } from './testing/axe';

const entry = (date: string) => ({
  date,
  title: `Entry ${date}`,
  explanation: 'Explanation',
  media_type: 'image',
  url: `https://apod.test/${date}.jpg`,
});

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNativeDateAdapter()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(App);
    el = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  /** Let the store send its request, then return it. */
  async function pending() {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
    return http.expectOne((r) => r.url === '/api/apod');
  }

  async function render() {
    TestBed.tick();
    await fixture.whenStable();
  }

  it('renders the header links and footer attribution', async () => {
    (await pending()).flush(entry('2026-12-11'));
    await render();

    expect(el.querySelector('mat-toolbar h1')?.textContent).toBe('NASA Space Photos');
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('mat-toolbar a'));
    expect(links.map((a) => [a.textContent?.trim(), a.getAttribute('href')])).toEqual([
      ['GitHub', 'https://github.com/CodeWritingCow/NASA-APOD-photo-gallery'],
      ['Portfolio', 'http://www.codewritingcow.com/projects/'],
    ]);
    const footer = el.querySelector('footer')?.textContent ?? '';
    expect(footer).toContain('Made by Gary Pang');
    expect(footer).toContain("powered by NASA's API");
  });

  it('lays out the media, details and date cards', async () => {
    (await pending()).flush(entry('2026-12-11'));
    await render();
    expect(el.querySelector('main.grid .media-card app-apod-media')).not.toBeNull();
    expect(el.querySelector('main.grid .details-card app-apod-details')).not.toBeNull();
    expect(el.querySelector('main.grid .date-card app-date-panel')).not.toBeNull();
  });

  it('exposes banner, navigation, main and contentinfo landmarks', async () => {
    (await pending()).flush(entry('2026-12-11'));
    await render();
    // Top-level <header> and <footer> map to banner and contentinfo.
    expect(el.querySelector(':scope > header mat-toolbar h1')).not.toBeNull();
    expect(el.querySelector(':scope > header nav')).not.toBeNull();
    expect(el.querySelectorAll(':scope > main').length).toBe(1);
    expect(el.querySelector(':scope > footer')).not.toBeNull();
  });

  it('has one h1 followed only by h2 headings', async () => {
    (await pending()).flush(entry('2026-12-11'));
    await render();
    const levels = Array.from(el.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h) => h.tagName);
    expect(levels[0]).toBe('H1');
    expect(levels.filter((l) => l === 'H1').length).toBe(1);
    expect(levels.slice(1).every((l) => l === 'H2')).toBe(true);
    // Media, details and date cards each start with an h2.
    for (const card of ['.media-card', '.details-card', '.date-card']) {
      expect(el.querySelector(`${card} h2`), card).not.toBeNull();
    }
  });

  it('names the displayed entry in the document title', async () => {
    const title = TestBed.inject(Title);
    (await pending()).flush(entry('2026-12-11'));
    await render();
    expect(title.getTitle()).toBe('Entry 2026-12-11 – NASA Space Photos');
  });

  it('announces loading and the loaded entry in one persistent live region', async () => {
    const req = await pending();
    fixture.detectChanges();
    const region = el.querySelector('.announcer');
    expect(region?.getAttribute('role')).toBe('status');
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.textContent?.trim()).toBe('Loading the latest picture…');

    req.flush(entry('2026-12-11'));
    await render();
    expect(el.querySelector('.announcer')).toBe(region);
    expect(region?.textContent?.trim()).toBe(
      'Showing Entry 2026-12-11, Friday, December 11, 2026.',
    );

    const calendar = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatCalendarHarness);
    await manualChangeDetection(() => calendar.selectCell({ text: '5' }));
    const next = await pending();
    fixture.detectChanges();
    expect(region?.textContent?.trim()).toBe('Loading the picture for Saturday, December 5, 2026…');
    next.flush(entry('2026-12-05'));
    await render();
    expect(el.querySelector('.announcer')).toBe(region);
    expect(region?.textContent?.trim()).toBe(
      'Showing Entry 2026-12-05, Saturday, December 5, 2026.',
    );
  });

  it('shows a loading indicator until the entry arrives', async () => {
    const req = await pending();
    fixture.detectChanges();
    expect(el.querySelector('mat-progress-bar')).not.toBeNull();
    expect(el.querySelector('.status')?.textContent).toContain('Loading');

    req.flush(entry('2026-12-11'));
    await render();
    expect(el.querySelector('mat-progress-bar')).toBeNull();
    expect(el.querySelector('app-apod-details .title')?.textContent).toBe('Entry 2026-12-11');
  });

  it('explains a rate limit', async () => {
    (await pending()).flush(
      { error: { code: 'rate_limited' } },
      { status: 429, statusText: 'Too Many' },
    );
    await render();
    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toMatch(/too many requests/i);
    expect(alert?.textContent).toMatch(/try again later/i);
    // The alert announces the error; the polite region stays quiet, and no entry is named.
    expect(el.querySelector('.announcer')?.textContent?.trim()).toBe('');
    expect(TestBed.inject(Title).getTitle()).toBe('NASA Space Photos');
  });

  it('shows a general error and keeps the date controls usable', async () => {
    (await pending()).flush(
      { error: { code: 'upstream_error' } },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await render();
    expect(el.querySelector('[role="alert"]')?.textContent).toMatch(/could not be reached/i);
    expect(el.querySelector('.media-card app-date-panel input')).not.toBeNull();

    // Pick another date from the calendar after the error.
    const calendar = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatCalendarHarness);
    await manualChangeDetection(() => calendar.selectCell({ text: '1' }));
    const req = await pending();
    expect(req.request.params.has('date')).toBe(true);
    req.flush(entry(req.request.params.get('date')!));
    await render();

    expect(el.querySelector('[role="alert"]')).toBeNull();
    expect(el.querySelector('app-apod-details .title')?.textContent).toContain('Entry ');
  });

  it('has no WCAG A/AA violations while loading, when loaded, or after an error', async () => {
    const req = await pending();
    fixture.detectChanges();
    await expectNoA11yViolations(el);

    req.flush(entry('2026-12-11'));
    await render();
    await expectNoA11yViolations(el);

    const calendar = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatCalendarHarness);
    await manualChangeDetection(() => calendar.selectCell({ text: '5' }));
    (await pending()).flush(
      { error: { code: 'not_found' } },
      { status: 404, statusText: 'Not Found' },
    );
    await render();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    await expectNoA11yViolations(el);
  });
});
