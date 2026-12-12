import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApodEntry, ApodStore } from './apod-store';
import { toApodDate } from './apod-date';

const entry = (date: string, extra: Partial<ApodEntry> = {}): ApodEntry => ({
  date,
  title: `Entry ${date}`,
  explanation: 'Text',
  media_type: 'image',
  url: `https://apod.test/${date}.jpg`,
  ...extra,
});

describe('ApodStore', () => {
  let store: ApodStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(ApodStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Let the resource issue its request, then return it. */
  function nextRequest() {
    TestBed.tick();
    return http.expectOne((req) => req.url === '/api/apod');
  }

  async function settle() {
    TestBed.tick();
    await TestBed.inject(ApplicationRef).whenStable();
  }

  it('requests the latest entry without a date on start', async () => {
    const req = nextRequest();
    expect(req.request.params.has('date')).toBe(false);
    req.flush(entry('2026-12-11'));
    await settle();

    expect(store.value()?.date).toBe('2026-12-11');
    expect(toApodDate(store.latestDate()!)).toBe('2026-12-11');
    expect(toApodDate(store.displayedDate()!)).toBe('2026-12-11');
    expect(store.isLatest()).toBe(true);
    expect(store.isLoading()).toBe(false);
  });

  it('sends a selected local date as YYYY-MM-DD', async () => {
    nextRequest().flush(entry('2026-12-11'));
    await settle();

    store.select(new Date(2017, 1, 1, 21, 30));
    const req = nextRequest();
    expect(req.request.params.get('date')).toBe('2017-02-01');
    expect(store.isLoading()).toBe(true);
    req.flush(entry('2017-02-01', { media_type: 'video' }));
    await settle();

    expect(store.value()?.media_type).toBe('video');
    expect(store.isLatest()).toBe(false);
    // The latest date is not overwritten by a past selection.
    expect(toApodDate(store.latestDate()!)).toBe('2026-12-11');
  });

  it('cancels a superseded request so the later selection wins', async () => {
    nextRequest().flush(entry('2026-12-11'));
    await settle();

    store.select(new Date(2020, 0, 1));
    const first = nextRequest();
    store.select(new Date(2021, 0, 1));
    const second = nextRequest();

    expect(first.cancelled).toBe(true);
    expect(second.request.params.get('date')).toBe('2021-01-01');
    second.flush(entry('2021-01-01'));
    await settle();
    expect(store.value()?.date).toBe('2021-01-01');
  });

  it('treats picking the latest date as the latest entry', async () => {
    nextRequest().flush(entry('2026-12-11'));
    await settle();

    store.select(new Date(2026, 11, 11));
    nextRequest().flush(entry('2026-12-11'));
    await settle();
    expect(store.isLatest()).toBe(true);
  });

  it('returns to the latest entry', async () => {
    nextRequest().flush(entry('2026-12-11'));
    await settle();
    store.select(new Date(2017, 1, 1));
    nextRequest().flush(entry('2017-02-01'));
    await settle();

    store.showLatest();
    const req = nextRequest();
    expect(req.request.params.has('date')).toBe(false);
    req.flush(entry('2026-12-11'));
    await settle();
    expect(store.isLatest()).toBe(true);
    expect(toApodDate(store.displayedDate()!)).toBe('2026-12-11');
  });

  it('exposes a rate-limit error for 429', async () => {
    nextRequest().flush(
      { error: { code: 'rate_limited' } },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await settle();
    expect(store.error()?.kind).toBe('rate_limited');
    expect(store.error()?.message).toMatch(/too many requests/i);
    expect(store.value()).toBeNull();
  });

  it('exposes other failures as general errors', async () => {
    nextRequest().flush(entry('2026-12-11'));
    await settle();

    store.select(new Date(2026, 11, 12));
    nextRequest().flush(
      { error: { code: 'entry_unavailable' } },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();
    expect(store.error()?.kind).toBe('unavailable');

    store.select(new Date(2017, 1, 1));
    nextRequest().flush(
      { error: { code: 'upstream_error' } },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await settle();
    expect(store.error()?.kind).toBe('network');

    // A later successful selection clears the error.
    store.select(new Date(2017, 1, 2));
    nextRequest().flush(entry('2017-02-02'));
    await settle();
    expect(store.error()).toBeNull();
    expect(store.value()?.date).toBe('2017-02-02');
  });
});
