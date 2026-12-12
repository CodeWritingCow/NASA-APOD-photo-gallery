/**
 * Calendar-date helpers for the APOD API's `YYYY-MM-DD` dates.
 *
 * Every function works on the visitor's *local* calendar date. Never use
 * `Date.prototype.toISOString()` here: it converts to UTC and can move the
 * date a day forward or back depending on the visitor's time zone.
 */

/** The first APOD entry, 1995-06-16, at local midnight. */
export const FIRST_APOD_DATE = new Date(1995, 5, 16);

const pad = (n: number) => String(n).padStart(2, '0');

/** Format a date's local calendar day as `YYYY-MM-DD`. */
export function toApodDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse `YYYY-MM-DD` into local midnight of that day, or `null` if it is not a real date. */
export function parseApodDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
    ? date
    : null;
}

/** Local midnight of the given moment's calendar day (defaults to now). */
export function startOfLocalDay(moment: Date = new Date()): Date {
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());
}

/** True when both dates fall on the same local calendar day. */
export function isSameLocalDay(a: Date | null, b: Date | null): boolean {
  return a !== null && b !== null && toApodDate(a) === toApodDate(b);
}
