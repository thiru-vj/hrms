/**
 * Display formatters. Locale-aware through `Intl`, zone-explicit, clock-free.
 * Components must use these instead of `toLocaleString` (doc 08 §4).
 */
import { invariant } from './assert';
import { isIsoDate, parseIsoDate } from './date';
import { isValidTimeZone, toDate } from './time-zone';

export const DEFAULT_LOCALE = 'en-US';

export type DateStyle = 'short' | 'medium' | 'long' | 'full';

export interface DateFormatOptions {
  /** Required for instants; ignored for calendar dates (`YYYY-MM-DD`), which have no zone. */
  timeZone?: string;
  locale?: string;
  style?: DateStyle;
}

export interface TimeFormatOptions {
  timeZone: string;
  locale?: string;
  /** Force a 12-hour (`true`) or 24-hour (`false`) clock. Default: the locale's choice. */
  hour12?: boolean;
}

export interface DateTimeFormatOptions extends TimeFormatOptions {
  style?: DateStyle;
}

function zoneFor(timeZone: string | undefined): string {
  invariant(timeZone !== undefined, 'formatDate: timeZone is required for instants');
  invariant(isValidTimeZone(timeZone), () => `Invalid time zone: "${timeZone}"`);
  return timeZone;
}

/**
 * Format a calendar date (`YYYY-MM-DD`, shown as-is) or an instant (shown in `timeZone`).
 * @example formatDate('2026-03-08', { style: 'medium' }) // "Mar 8, 2026"
 */
export function formatDate(value: string | Date, options: DateFormatOptions = {}): string {
  const { locale = DEFAULT_LOCALE, style = 'medium' } = options;
  if (typeof value === 'string' && isIsoDate(value)) {
    return new Intl.DateTimeFormat(locale, { dateStyle: style, timeZone: 'UTC' }).format(
      parseIsoDate(value),
    );
  }
  const timeZone = zoneFor(options.timeZone);
  return new Intl.DateTimeFormat(locale, { dateStyle: style, timeZone }).format(toDate(value));
}

/** Format an instant as date + time in `timeZone`. */
export function formatDateTime(instant: string | Date, options: DateTimeFormatOptions): string {
  const { locale = DEFAULT_LOCALE, style = 'medium', hour12 } = options;
  const timeZone = zoneFor(options.timeZone);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: style,
    timeStyle: 'short',
    timeZone,
    ...(hour12 === undefined ? {} : { hour12 }),
  }).format(toDate(instant));
}

/** Format the wall-clock time of an instant in `timeZone`. */
export function formatTime(instant: string | Date, options: TimeFormatOptions): string {
  const { locale = DEFAULT_LOCALE, hour12 } = options;
  const timeZone = zoneFor(options.timeZone);
  return new Intl.DateTimeFormat(locale, {
    timeStyle: 'short',
    timeZone,
    ...(hour12 === undefined ? {} : { hour12 }),
  }).format(toDate(instant));
}

/**
 * Compact duration: `0m`, `45m`, `8h`, `7h 45m`. Negative values get a leading `-`.
 * Fractions of a minute are truncated.
 */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—';
  const total = Math.trunc(Math.abs(minutes));
  const sign = minutes < 0 && total > 0 ? '-' : '';
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${sign}${m}m`;
  if (m === 0) return `${sign}${h}h`;
  return `${sign}${h}h ${m}m`;
}

const RELATIVE_UNITS: readonly {
  unit: Intl.RelativeTimeFormatUnit;
  seconds: number;
  below: number;
}[] = [
  { unit: 'second', seconds: 1, below: 45 },
  { unit: 'minute', seconds: 60, below: 45 * 60 },
  { unit: 'hour', seconds: 3600, below: 22 * 3600 },
  { unit: 'day', seconds: 86_400, below: 26 * 86_400 },
  { unit: 'month', seconds: 30 * 86_400, below: 320 * 86_400 },
  { unit: 'year', seconds: 365 * 86_400, below: Number.POSITIVE_INFINITY },
];

export interface RelativeFormatOptions {
  /** The reference "now". Required: formatters never read the clock. */
  now: string | Date;
  locale?: string;
}

/**
 * "just now"-style relative time: `now`, `5 minutes ago`, `yesterday`, `in 3 days`.
 */
export function formatRelative(instant: string | Date, options: RelativeFormatOptions): string {
  const { locale = DEFAULT_LOCALE } = options;
  const diffSeconds = (toDate(instant).getTime() - toDate(options.now).getTime()) / 1000;
  const abs = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (abs < 45) return rtf.format(0, 'second');
  const unit =
    RELATIVE_UNITS.find((u) => abs < u.below) ?? RELATIVE_UNITS[RELATIVE_UNITS.length - 1];
  invariant(unit, 'formatRelative: no unit');
  return rtf.format(Math.round(diffSeconds / unit.seconds), unit.unit);
}

export interface NumberFormatOptions {
  locale?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

/** Locale-aware number, default up to 2 fraction digits. */
export function formatNumber(value: number, options: NumberFormatOptions = {}): string {
  const { locale = DEFAULT_LOCALE, minimumFractionDigits = 0, maximumFractionDigits = 2 } = options;
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits }).format(
    value,
  );
}

/**
 * Format a ratio as a percentage: `formatPercent(0.425)` → `42.5%`.
 * Default up to 1 fraction digit.
 */
export function formatPercent(ratio: number, options: NumberFormatOptions = {}): string {
  const { locale = DEFAULT_LOCALE, minimumFractionDigits = 0, maximumFractionDigits = 1 } = options;
  if (!Number.isFinite(ratio)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(ratio);
}

/** Leave-day amounts: `1 day`, `0.5 days`, `2.5 days`. */
export function formatDayCount(days: number, options: { locale?: string } = {}): string {
  const label = Math.abs(days) === 1 ? 'day' : 'days';
  return `${formatNumber(days, { maximumFractionDigits: 2, ...options })} ${label}`;
}
