import {
  FIRST_APOD_DATE,
  isSameLocalDay,
  parseApodDate,
  startOfLocalDay,
  toApodDate,
} from './apod-date';

// `npm run test:timezones` runs this file under several TZ values.
const tz = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env[
  'TZ'
];

describe(`apod-date (TZ=${tz ?? 'system default'})`, () => {
  it('runs in the requested time zone', () => {
    // 2026-03-10 is after US DST starts (Mar 8) and during Australian DST.
    const offset = new Date(2026, 2, 10).getTimezoneOffset();
    if (tz === 'America/Los_Angeles') expect(offset).toBe(7 * 60);
    if (tz === 'Australia/Sydney') expect(offset).toBe(-11 * 60);
  });

  it('formats the local calendar day as YYYY-MM-DD', () => {
    expect(toApodDate(new Date(2017, 1, 1))).toBe('2017-02-01');
    expect(toApodDate(FIRST_APOD_DATE)).toBe('1995-06-16');
    expect(toApodDate(new Date(2024, 11, 31, 23, 59))).toBe('2024-12-31');
  });

  it('keeps an evening selection west of UTC on the same day', () => {
    // Visitor in UTC-08:00/-07:00 at 2026-03-10 20:00 selects 2026-03-10.
    const evening = new Date(2026, 2, 10, 20, 0);
    expect(toApodDate(evening)).toBe('2026-03-10');
    if (tz === 'America/Los_Angeles') {
      // The old UTC-based conversion would have sent the next day.
      expect(evening.toISOString().slice(0, 10)).toBe('2026-03-11');
    }
  });

  it('keeps a morning selection east of UTC on the same day', () => {
    // Visitor in UTC+10:00/+11:00 at 2026-03-10 07:00 selects 2026-03-10.
    const morning = new Date(2026, 2, 10, 7, 0);
    expect(toApodDate(morning)).toBe('2026-03-10');
    if (tz === 'Australia/Sydney') {
      // The old UTC-based conversion would have sent the previous day.
      expect(morning.toISOString().slice(0, 10)).toBe('2026-03-09');
    }
  });

  it('parses YYYY-MM-DD to local midnight', () => {
    const d = parseApodDate('2017-02-01')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([
      2017, 1, 1, 0, 0,
    ]);
    expect(toApodDate(d)).toBe('2017-02-01');
  });

  it('rejects malformed or impossible dates', () => {
    expect(parseApodDate('2017-2-1')).toBeNull();
    expect(parseApodDate('2023-02-29')).toBeNull();
    expect(parseApodDate('2017-13-01')).toBeNull();
    expect(parseApodDate('')).toBeNull();
  });

  it('round-trips every day across a DST change', () => {
    for (let day = 1; day <= 31; day++) {
      const s = `2026-03-${String(day).padStart(2, '0')}`;
      expect(toApodDate(parseApodDate(s)!)).toBe(s);
    }
  });

  it('computes local start of day and same-day comparisons', () => {
    const start = startOfLocalDay(new Date(2026, 2, 10, 23, 30));
    expect(start.getHours()).toBe(0);
    expect(toApodDate(start)).toBe('2026-03-10');
    expect(isSameLocalDay(new Date(2026, 2, 10, 1), new Date(2026, 2, 10, 23))).toBe(true);
    expect(isSameLocalDay(new Date(2026, 2, 10), new Date(2026, 2, 11))).toBe(false);
    expect(isSameLocalDay(null, new Date())).toBe(false);
  });
});
