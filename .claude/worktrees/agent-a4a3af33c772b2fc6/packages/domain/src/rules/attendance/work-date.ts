import { instantToZonedDate } from '@hrms/shared-utils';
import type { IsoDate, IsoInstant, TimeZone } from '../../ids';

/**
 * The work date of an instant: its calendar date in the employee's zone.
 * A check-in at 00:30 local time belongs to that new day, whatever the UTC date is.
 */
export function workDateFor(instant: IsoInstant | Date, zone: TimeZone): IsoDate {
  return instantToZonedDate(instant, zone);
}
