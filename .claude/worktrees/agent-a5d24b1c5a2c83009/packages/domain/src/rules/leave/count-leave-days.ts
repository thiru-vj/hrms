import { epochDay, fromEpochDay, isWeekendDay } from '@hrms/shared-utils';
import type { Weekday } from '../../enums/attendance';
import type { IsoDate } from '../../ids';
import { LeaveDayKind } from '../../models/leave';
import type { LeaveDayBreakdown } from '../../models/leave';
import { assertValidLeaveSpan, toSlotRange } from './overlap';
import type { LeaveSpan } from './overlap';

export interface HolidayLike {
  date: IsoDate;
  name: string;
}

export interface LeaveDayCountInput extends LeaveSpan {
  /** Organization weekend (ISO weekdays). */
  weekendDays: readonly Weekday[];
  holidays: readonly HolidayLike[];
  /** Policy flag: count weekends and holidays inside the range (doc 04 `leave_policies`). */
  countHolidaysAndWeekends: boolean;
}

export interface LeaveDayCount {
  /** Total chargeable days, in steps of 0.5. */
  days: number;
  breakdown: LeaveDayBreakdown[];
}

/**
 * Count chargeable leave days, per date, using the half-day slot model.
 * Weekends and holidays count as 0 unless the policy counts them.
 * Holidays win over weekends when a holiday falls on a weekend.
 *
 * @throws DomainError INVALID_DATE_RANGE / INVALID_LEAVE_SESSION for an invalid span.
 */
export function countLeaveDays(input: LeaveDayCountInput): LeaveDayCount {
  assertValidLeaveSpan(input);
  const range = toSlotRange(input);
  const holidayByDate = new Map(input.holidays.map((h) => [h.date, h.name]));
  const breakdown: LeaveDayBreakdown[] = [];

  for (let day = epochDay(input.startDate); day <= epochDay(input.endDate); day += 1) {
    const date = fromEpochDay(day);
    const portion = (Math.min(range.end, day * 2 + 2) - Math.max(range.start, day * 2)) / 2;
    const holidayName = holidayByDate.get(date) ?? null;
    const kind =
      holidayName !== null
        ? LeaveDayKind.HOLIDAY
        : isWeekendDay(date, input.weekendDays)
          ? LeaveDayKind.WEEKEND
          : LeaveDayKind.WORKING;
    const counted = input.countHolidaysAndWeekends || kind === LeaveDayKind.WORKING ? portion : 0;
    breakdown.push({ date, kind, counted, holidayName });
  }

  return { days: breakdown.reduce((sum, d) => sum + d.counted, 0), breakdown };
}
