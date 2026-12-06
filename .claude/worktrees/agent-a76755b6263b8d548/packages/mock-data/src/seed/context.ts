/**
 * Shared generation context: the target day, the zone, seeded streams and a fast
 * local-time → UTC clock.
 *
 * The clock caches one `Intl.DateTimeFormat` per zone. The generator converts thousands of
 * wall-clock times, and the shared-utils helpers build a formatter per call, which would
 * blow the browser time budget. The tests check that this clock agrees with
 * `zonedDateTimeToInstant` and that every stored instant maps back to its work date via
 * the domain `workDateFor`.
 */
import { addDays, isValidTimeZone, isIsoDate, yearOf } from '@hrms/shared-utils';
import type { IsoDate, IsoInstant, TimeZone } from '@hrms/domain';
import { streamFor } from '../random';
import type { Rng } from '../random';

const MS_PER_MINUTE = 60_000;

export interface ZoneClock {
  readonly zone: TimeZone;
  /** UTC epoch ms at which the wall clock in the zone shows `date` + `minutes` after midnight. */
  ms(date: IsoDate, minutes: number): number;
  /** As {@link ZoneClock.ms}, as an ISO instant. `time` is `HH:mm` or minutes after midnight. */
  at(date: IsoDate, time: string | number): IsoInstant;
  /** UTC offset of the zone at a UTC epoch ms, in ms. */
  offsetMs(utcMs: number): number;
}

function timeToMinutes(time: string | number): number {
  if (typeof time === 'number') return time;
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

export function createZoneClock(zone: TimeZone): ZoneClock {
  if (!isValidTimeZone(zone)) throw new Error(`Invalid time zone: "${zone}"`);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const offsetCache = new Map<number, number>();

  const offsetMs = (utcMs: number): number => {
    // Offsets change on whole minutes at most; cache by minute.
    const key = Math.floor(utcMs / MS_PER_MINUTE);
    const hit = offsetCache.get(key);
    if (hit !== undefined) return hit;
    const parts: Record<string, number> = {};
    for (const p of fmt.formatToParts(new Date(key * MS_PER_MINUTE))) {
      if (p.type !== 'literal') parts[p.type] = Number(p.value);
    }
    const asUtc = Date.UTC(
      parts.year ?? 1970,
      (parts.month ?? 1) - 1,
      parts.day ?? 1,
      (parts.hour ?? 0) % 24,
      parts.minute ?? 0,
      parts.second ?? 0,
    );
    const offset = asUtc - key * MS_PER_MINUTE;
    offsetCache.set(key, offset);
    return offset;
  };

  const ms = (date: IsoDate, minutes: number): number => {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number];
    const guess = Date.UTC(y, m - 1, d) + minutes * MS_PER_MINUTE;
    const first = offsetMs(guess);
    let utc = guess - first;
    const second = offsetMs(utc);
    if (second !== first) {
      // Near a transition: prefer the offset that maps back to the requested wall time.
      const alt = guess - second;
      utc = alt + offsetMs(alt) === guess ? alt : utc;
    }
    return utc;
  };

  return {
    zone,
    ms,
    at: (date, time) => new Date(ms(date, timeToMinutes(time))).toISOString(),
    offsetMs,
  };
}

export interface SeedContext {
  readonly seed: number;
  /** The day the dataset is generated for (in the organization zone). */
  readonly today: IsoDate;
  readonly yesterday: IsoDate;
  readonly timeZone: TimeZone;
  /** Calendar year of `today` (the leave year starts in January). */
  readonly year: number;
  /** Local midnight starting `today`: the reference "now" for evaluations. */
  readonly now: IsoInstant;
  readonly clock: ZoneClock;
  /** A named, independent random stream. */
  rng(label: string): Rng;
  /** `today + days`. */
  day(days: number): IsoDate;
}

export function createSeedContext(options: {
  seed: number;
  today: IsoDate;
  timeZone: TimeZone;
}): SeedContext {
  const { seed, today, timeZone } = options;
  if (!Number.isFinite(seed)) throw new Error('generateDemoDataset: seed must be finite');
  if (!isIsoDate(today)) throw new Error(`generateDemoDataset: invalid today "${today}"`);
  const clock = createZoneClock(timeZone);
  return {
    seed,
    today,
    yesterday: addDays(today, -1),
    timeZone,
    year: yearOf(today),
    now: clock.at(today, 0),
    clock,
    rng: (label) => streamFor(seed, label),
    day: (days) => addDays(today, days),
  };
}

/** `HH:mm` from minutes after midnight. */
export function hhmm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
