import {
  addDays,
  isWeekendDay,
  isoWeekday,
  localTimeToMinutes,
  minutesBetween,
  startOfZonedDay,
  toDate,
  zonedDateTimeToInstant,
} from '@hrms/shared-utils';
import { AttendanceStatus } from '../../enums/attendance';
import type { Weekday } from '../../enums/attendance';
import type { IsoDate, IsoInstant, LocalTime, TimeZone } from '../../ids';
import type { AttendanceEvaluation } from '../../models/attendance';

/** The schedule fields evaluation needs (`ScheduleSnapshot` and `WorkSchedule` satisfy it). */
export interface ScheduleRule {
  startTime: LocalTime;
  endTime: LocalTime;
  graceMinutes: number;
  workingDays: readonly Weekday[];
}

/** The time fields of a record (`AttendanceRecord` satisfies it). */
export interface AttendanceTimes {
  workDate: IsoDate;
  checkInAt: IsoInstant | null;
  checkOutAt: IsoInstant | null;
}

export interface EvaluateDayContext {
  /** Reference instant; decides whether a missing check-out is final. */
  now: IsoInstant;
  /** Organization weekend (company settings). Default: none. */
  weekendDays?: readonly Weekday[];
  isHoliday?: boolean;
  /** Approved leave on this date: 0, 0.5 or 1. Default 0. */
  leavePortion?: number;
  /** Worked less than this (with a check-out) → HALF_DAY. Default: half the scheduled minutes. */
  halfDayThresholdMinutes?: number;
}

export interface ScheduleWindow {
  start: IsoInstant;
  end: IsoInstant;
  scheduledMinutes: number;
}

/**
 * The schedule's start and end instants on `workDate` in `zone`.
 * An end time at or before the start time means the shift ends the next day.
 * Durations are real elapsed minutes, so DST days are 1 h shorter or longer.
 */
export function scheduleWindow(
  workDate: IsoDate,
  schedule: ScheduleRule,
  zone: TimeZone,
): ScheduleWindow {
  const crossesMidnight =
    localTimeToMinutes(schedule.endTime) <= localTimeToMinutes(schedule.startTime);
  const start = zonedDateTimeToInstant(workDate, schedule.startTime, zone);
  const end = zonedDateTimeToInstant(
    crossesMidnight ? addDays(workDate, 1) : workDate,
    schedule.endTime,
    zone,
  );
  return { start, end, scheduledMinutes: minutesBetween(start, end) };
}

/** A working day is not an organization weekend day and is in the schedule's working days. */
export function isWorkingDay(
  date: IsoDate,
  schedule: Pick<ScheduleRule, 'workingDays'> | null,
  weekendDays: readonly Weekday[] = [],
): boolean {
  if (isWeekendDay(date, weekendDays)) return false;
  return schedule ? schedule.workingDays.includes(isoWeekday(date)) : true;
}

/**
 * Evaluate one attendance day.
 *
 * - **late**: minutes after schedule start when beyond the grace period (else 0)
 * - **early departure**: minutes before schedule end at check-out (0 without check-out)
 * - **worked**: check-in → check-out, across midnight if needed (0 without check-out)
 * - **missing check-out**: checked in, not out, and the day is over (`now` ≥ the later of
 *   schedule end and the next local midnight)
 * - **status**: ON_LEAVE / HOLIDAY / WEEKLY_OFF / ABSENT without a check-in; otherwise
 *   HALF_DAY (half-day leave, or worked below the threshold) or PRESENT.
 *   Late and early flags apply on working days only.
 */
export function evaluateDay(
  record: AttendanceTimes,
  schedule: ScheduleRule | null,
  zone: TimeZone,
  context: EvaluateDayContext,
): AttendanceEvaluation {
  const leavePortion = context.leavePortion ?? 0;
  const working =
    isWorkingDay(record.workDate, schedule, context.weekendDays) && !context.isHoliday;

  if (record.checkInAt === null) {
    const status =
      leavePortion >= 1
        ? AttendanceStatus.ON_LEAVE
        : context.isHoliday
          ? AttendanceStatus.HOLIDAY
          : !working
            ? AttendanceStatus.WEEKLY_OFF
            : AttendanceStatus.ABSENT;
    return {
      workedMinutes: 0,
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      missingCheckout: false,
      status,
    };
  }

  const window = schedule ? scheduleWindow(record.workDate, schedule, zone) : null;
  const nextMidnight = startOfZonedDay(addDays(record.workDate, 1), zone);
  const dayClose =
    window && toDate(window.end).getTime() > toDate(nextMidnight).getTime()
      ? window.end
      : nextMidnight;
  const missingCheckout =
    record.checkOutAt === null && toDate(context.now).getTime() >= toDate(dayClose).getTime();

  const workedMinutes =
    record.checkOutAt === null
      ? 0
      : Math.max(0, minutesBetween(record.checkInAt, record.checkOutAt));

  let lateMinutes = 0;
  let earlyDepartureMinutes = 0;
  if (window && schedule && working) {
    const lateBy = minutesBetween(window.start, record.checkInAt);
    lateMinutes = lateBy > schedule.graceMinutes ? lateBy : 0;
    if (record.checkOutAt !== null) {
      earlyDepartureMinutes = Math.max(0, minutesBetween(record.checkOutAt, window.end));
    }
  }

  const threshold =
    context.halfDayThresholdMinutes ?? (window ? Math.floor(window.scheduledMinutes / 2) : 0);
  const shortDay = record.checkOutAt !== null && working && workedMinutes < threshold;
  const status =
    leavePortion > 0 && leavePortion < 1
      ? AttendanceStatus.HALF_DAY
      : shortDay
        ? AttendanceStatus.HALF_DAY
        : AttendanceStatus.PRESENT;

  return { workedMinutes, lateMinutes, earlyDepartureMinutes, missingCheckout, status };
}
