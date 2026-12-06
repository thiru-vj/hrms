/**
 * Calendar-date helpers. A calendar date is a `YYYY-MM-DD` string with no time zone.
 * Arithmetic runs on UTC midnights, so results never depend on the host's zone.
 */
import { invariant } from './assert';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH_RE = /^(\d{4})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const ISO_WEEKDAYS: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/** `true` when `value` is a real calendar date in `YYYY-MM-DD` form (rejects 2025-02-30). */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** `true` when `value` is `YYYY-MM` with a valid month. */
export function isIsoMonth(value: string): boolean {
  const match = ISO_MONTH_RE.exec(value);
  return match !== null && Number(match[2]) >= 1 && Number(match[2]) <= 12;
}

/**
 * Parse `YYYY-MM-DD` into a `Date` at UTC midnight of that day.
 * @throws InvariantError on malformed or impossible dates.
 */
export function parseIsoDate(value: string): Date {
  invariant(isIsoDate(value), () => `Invalid ISO date: "${value}"`);
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Format a `Date` as `YYYY-MM-DD`.
 * The calendar day is read in `timeZone` (default `UTC`, which round-trips {@link parseIsoDate}).
 */
export function toIsoDate(date: Date, timeZone = 'UTC'): string {
  invariant(!Number.isNaN(date.getTime()), 'toIsoDate: invalid Date');
  if (timeZone === 'UTC') {
    return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year').padStart(4, '0')}-${get('month')}-${get('day')}`;
}

/** Days since 1970-01-01 (can be negative). Used by the leave slot model. */
export function epochDay(date: string): number {
  return Math.round(parseIsoDate(date).getTime() / MS_PER_DAY);
}

/** Inverse of {@link epochDay}. */
export function fromEpochDay(day: number): string {
  return toIsoDate(new Date(day * MS_PER_DAY));
}

export function addDays(date: string, days: number): string {
  return fromEpochDay(epochDay(date) + days);
}

/** Whole days from `from` to `to` (`to - from`). */
export function diffDays(to: string, from: string): number {
  return epochDay(to) - epochDay(from);
}

/** Lexicographic compare works for ISO dates; this is the explicit, validated form. */
export function compareIsoDates(a: string, b: string): number {
  return epochDay(a) - epochDay(b);
}

/** `from` ≤ `date` ≤ `to`. */
export function isDateWithin(date: string, from: string, to: string): boolean {
  const d = epochDay(date);
  return d >= epochDay(from) && d <= epochDay(to);
}

/**
 * Every calendar date from `from` to `to`, both inclusive.
 * Returns `[]` when `to` is before `from`.
 */
export function eachDay(from: string, to: string): string[] {
  const start = epochDay(from);
  const end = epochDay(to);
  const days: string[] = [];
  for (let day = start; day <= end; day += 1) days.push(fromEpochDay(day));
  return days;
}

/** ISO weekday of a calendar date: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): IsoWeekday {
  const day = parseIsoDate(date).getUTCDay();
  return (day === 0 ? 7 : day) as IsoWeekday;
}

/** `true` when the date's ISO weekday is one of `weekendDays`. */
export function isWeekendDay(date: string, weekendDays: readonly IsoWeekday[]): boolean {
  return weekendDays.includes(isoWeekday(date));
}

/** `YYYY-MM` of a calendar date. */
export function monthOf(date: string): string {
  invariant(isIsoDate(date), () => `Invalid ISO date: "${date}"`);
  return date.slice(0, 7);
}

/** First and last calendar date of a `YYYY-MM` month. */
export function monthRange(month: string): { from: string; to: string } {
  invariant(isIsoMonth(month), () => `Invalid ISO month: "${month}"`);
  const [y, m] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${pad(last)}` };
}

/** Shift a `YYYY-MM` month by `months`. */
export function addMonths(month: string, months: number): string {
  invariant(isIsoMonth(month), () => `Invalid ISO month: "${month}"`);
  const [y, m] = month.split('-').map(Number) as [number, number];
  const date = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}`;
}

/** Calendar year of a date. */
export function yearOf(date: string): number {
  return parseIsoDate(date).getUTCFullYear();
}
