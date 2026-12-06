/**
 * Instant ⇄ zoned wall-clock helpers. An instant is an ISO-8601 UTC string
 * (`2026-12-05T09:03:00.000Z`) or a `Date`. Nothing here reads the system clock or zone.
 */
import { TZDate } from '@date-fns/tz';
import { invariant } from './assert';
import { isIsoDate, parseIsoDate } from './date';

const LOCAL_TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;
const MS_PER_MINUTE = 60_000;

/** `true` for a valid IANA zone name (or `UTC`) supported by the runtime. */
export function isValidTimeZone(zone: string): boolean {
  if (zone.trim() === '') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** `true` for `HH:mm` or `HH:mm:ss` (24h). */
export function isLocalTime(value: string): boolean {
  return LOCAL_TIME_RE.test(value);
}

/** Parse an instant (ISO string or Date) into a valid `Date`. */
export function toDate(instant: string | Date): Date {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  invariant(!Number.isNaN(date.getTime()), () => `Invalid instant: "${String(instant)}"`);
  return date;
}

/** Canonical UTC ISO string (`…Z`) of an instant. */
export function toIsoInstant(instant: string | Date): string {
  return toDate(instant).toISOString();
}

function zoned(instant: string | Date, zone: string): TZDate {
  invariant(isValidTimeZone(zone), () => `Invalid time zone: "${zone}"`);
  return new TZDate(toDate(instant).getTime(), zone);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** The calendar date (`YYYY-MM-DD`) an instant falls on in `zone`. */
export function instantToZonedDate(instant: string | Date, zone: string): string {
  const d = zoned(instant, zone);
  return `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The wall-clock time (`HH:mm`) of an instant in `zone`. */
export function instantToZonedTime(instant: string | Date, zone: string): string {
  const d = zoned(instant, zone);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Minutes since local midnight of an instant in `zone`. */
export function instantToZonedMinutes(instant: string | Date, zone: string): number {
  const d = zoned(instant, zone);
  return d.getHours() * 60 + d.getMinutes();
}

/** UTC offset of `zone` at `instant`, in minutes (Asia/Kolkata → 330, New York winter → -300). */
export function zoneOffsetMinutes(instant: string | Date, zone: string): number {
  return -zoned(instant, zone).getTimezoneOffset();
}

/**
 * The instant at which the wall clock in `zone` shows `date` + `time`.
 *
 * DST: a time inside a spring-forward gap (e.g. 02:30 in New York on the March change day)
 * resolves to the instant one hour later on the new offset (03:30 EDT). An ambiguous
 * fall-back time (01:30 on the November change day) resolves to the first occurrence (EDT).
 */
export function zonedDateTimeToInstant(date: string, time: string, zone: string): string {
  invariant(isIsoDate(date), () => `Invalid ISO date: "${date}"`);
  const match = LOCAL_TIME_RE.exec(time);
  invariant(match, () => `Invalid local time: "${time}"`);
  invariant(isValidTimeZone(zone), () => `Invalid time zone: "${zone}"`);
  const day = parseIsoDate(date);
  const result = new TZDate(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate(),
    Number(match[1]),
    Number(match[2]),
    Number(match[3] ?? 0),
    zone,
  );
  return new Date(result.getTime()).toISOString();
}

/** The instant of local midnight starting `date` in `zone`. */
export function startOfZonedDay(date: string, zone: string): string {
  return zonedDateTimeToInstant(date, '00:00', zone);
}

/** Whole minutes from `from` to `to` (truncated toward zero). */
export function minutesBetween(from: string | Date, to: string | Date): number {
  return Math.trunc((toDate(to).getTime() - toDate(from).getTime()) / MS_PER_MINUTE);
}

/** Add minutes to an instant; returns a UTC ISO string. */
export function addMinutes(instant: string | Date, minutes: number): string {
  return new Date(toDate(instant).getTime() + minutes * MS_PER_MINUTE).toISOString();
}

/** Parse `HH:mm[:ss]` into minutes after midnight. */
export function localTimeToMinutes(time: string): number {
  const match = LOCAL_TIME_RE.exec(time);
  invariant(match, () => `Invalid local time: "${time}"`);
  return Number(match[1]) * 60 + Number(match[2]);
}
