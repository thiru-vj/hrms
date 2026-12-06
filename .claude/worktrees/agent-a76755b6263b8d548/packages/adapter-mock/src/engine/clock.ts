import type { Clock } from '@hrms/data-access';
import type { IsoDate, IsoInstant, TimeZone } from '@hrms/domain';
import { instantToZonedDate } from '@hrms/shared-utils';

/** The data-access clock plus "today" in the organization's time zone. */
export interface EngineClock {
  now(): Date;
  /** `now()` as an ISO-8601 UTC instant. */
  nowIso(): IsoInstant;
  /** Today's calendar date in the organization zone. */
  today(): IsoDate;
  /** Today's calendar date in `zone` (e.g. an employee's own zone). */
  todayIn(zone: TimeZone): IsoDate;
  readonly timeZone: TimeZone;
}

/** `timeZone` is read lazily so a reset dataset with another zone is picked up. */
export function createEngineClock(clock: Clock, timeZone: () => TimeZone): EngineClock {
  return {
    now: () => clock.now(),
    nowIso: () => clock.now().toISOString(),
    today: () => instantToZonedDate(clock.now(), timeZone()),
    todayIn: (zone) => instantToZonedDate(clock.now(), zone),
    get timeZone() {
      return timeZone();
    },
  };
}
