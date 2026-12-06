/**
 * Shared read model for the `attendance` and `corrections` mock services (B18/B19).
 *
 * Every rule comes from `@hrms/domain` (`evaluateDay`, `isWorkingDay`, `countLeaveDays`,
 * `workDateFor`). The shared-utils zone helpers build `Intl` formatters on every call, so the
 * indexes below are memoized on the identity of the frozen DB collections (a write replaces
 * the array, which invalidates the memo) and per-minute for "now"-dependent values.
 */
import {
  AttendanceStatus,
  LeaveSession,
  LeaveStatus,
  countLeaveDays,
  evaluateDay,
  isWorkingDay,
} from '@hrms/domain';
import type {
  AttendanceCounts,
  AttendanceDay,
  AttendanceEvaluation,
  AttendanceRecord,
  DayLeaveInfo,
  EmployeeId,
  Holiday,
  IsoDate,
  IsoInstant,
  ScheduleSnapshot,
  TeamAttendanceRow,
  TimeZone,
  WorkSchedule,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import { addDays, diffDays, instantToZonedDate, isIsoDate } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { toEmployeeRef } from '../engine/views';

/** Longest `myHistory` / `employeeHistory` range (one leap year). */
export const MAX_HISTORY_DAYS = 366;

const MS_PER_MINUTE = 60_000;

const dayKey = (employeeId: string, date: IsoDate): string => `${employeeId}|${date}`;

/** Memoize `build(source)` on the identity of `source` (a frozen DB collection). */
function memoOn<S extends object, R>(build: (source: S) => R): (source: S) => R {
  const cache = new WeakMap<S, R>();
  return (source) => {
    const hit = cache.get(source);
    if (hit !== undefined) return hit;
    const value = build(source);
    cache.set(source, value);
    return value;
  };
}

const recordIndexOf = memoOn((records: readonly AttendanceRecord[]) => {
  const map = new Map<string, AttendanceRecord>();
  for (const r of records) map.set(dayKey(r.employeeId, r.workDate), r);
  return map;
});

const holidayIndexOf = memoOn(
  (holidays: readonly Holiday[]) => new Map(holidays.map((h) => [h.date, h])),
);

const scheduleIndexOf = memoOn(
  (schedules: readonly WorkSchedule[]) => new Map(schedules.map((s) => [s.id, s])),
);

const assignmentIndexOf = memoOn(
  (assignments: MockContext['db']['data']['scheduleAssignments']) => {
    const map = new Map<string, (typeof assignments)[number][]>();
    for (const a of assignments) {
      const list = map.get(a.employeeId) ?? [];
      list.push(a);
      map.set(a.employeeId, list);
    }
    return map;
  },
);

const pendingCorrectionIndexOf = memoOn(
  (corrections: MockContext['db']['data']['corrections']) =>
    new Set(
      corrections
        .filter((c) => c.status === 'PENDING')
        .map((c) => dayKey(c.employee.id, c.workDate)),
    ),
);

/**
 * Approved leave per `employeeId|date`. Depends on leave requests, holidays and the weekend,
 * so it is memoized on all three.
 */
const leaveIndexCache = new WeakMap<
  object,
  { holidays: object; weekend: string; map: Map<string, DayLeaveInfo> }
>();

function leaveIndex(ctx: MockContext): Map<string, DayLeaveInfo> {
  const { leaveRequests, holidays, settings } = ctx.db.data;
  const weekend = settings.weekendDays.join(',');
  const hit = leaveIndexCache.get(leaveRequests);
  if (hit?.holidays === holidays && hit.weekend === weekend) return hit.map;
  const map = new Map<string, DayLeaveInfo>();
  for (const r of leaveRequests) {
    if (r.status !== LeaveStatus.APPROVED) continue;
    const { breakdown } = countLeaveDays({
      startDate: r.startDate,
      endDate: r.endDate,
      startSession: r.startSession,
      endSession: r.endSession,
      weekendDays: settings.weekendDays,
      holidays,
      countHolidaysAndWeekends: false,
    });
    for (const d of breakdown) {
      if (d.counted <= 0) continue;
      const session =
        d.counted >= 1
          ? LeaveSession.FULL
          : d.date === r.startDate && r.startSession === LeaveSession.SECOND_HALF
            ? LeaveSession.SECOND_HALF
            : LeaveSession.FIRST_HALF;
      map.set(dayKey(r.employee.id, d.date), {
        requestId: r.id,
        leaveTypeName: r.leaveType.name,
        portion: d.counted,
        session,
      });
    }
  }
  leaveIndexCache.set(leaveRequests, { holidays, weekend, map });
  return map;
}

/** The employee's own zone, else the organization's. */
export function zoneOf(ctx: MockContext, employee: Pick<EmployeeRow, 'timeZone'>): TimeZone {
  return employee.timeZone ?? ctx.db.data.organization.timeZone;
}

/** `now` truncated to the minute (memo key for "now"-dependent values). */
function minuteOf(ctx: MockContext): number {
  return Math.floor(ctx.clock.now().getTime() / MS_PER_MINUTE);
}

const todayCache = new Map<TimeZone, { minute: number; date: IsoDate }>();

/** Today's date in `zone`, memoized per minute. */
export function todayIn(ctx: MockContext, zone: TimeZone): IsoDate {
  const minute = minuteOf(ctx);
  const hit = todayCache.get(zone);
  if (hit?.minute === minute) return hit.date;
  const date = instantToZonedDate(ctx.clock.now(), zone);
  todayCache.set(zone, { minute, date });
  return date;
}

export function snapshotOf(schedule: WorkSchedule): ScheduleSnapshot {
  return {
    scheduleId: schedule.id,
    name: schedule.name,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    graceMinutes: schedule.graceMinutes,
    workingDays: [...schedule.workingDays],
  };
}

/**
 * The schedule in force for an employee on `date`: a dated assignment, else the employee's
 * current schedule, else the company default. Reads the B17 tables directly.
 */
export function scheduleFor(
  ctx: MockContext,
  employee: Pick<EmployeeRow, 'id' | 'workSchedule'>,
  date: IsoDate,
): WorkSchedule | null {
  const { data } = ctx.db;
  const byId = scheduleIndexOf(data.schedules);
  const assignment = (assignmentIndexOf(data.scheduleAssignments).get(employee.id) ?? [])
    .filter((a) => a.effectiveFrom <= date && (a.effectiveTo === null || a.effectiveTo >= date))
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1))[0];
  const id =
    assignment?.schedule.id ?? employee.workSchedule?.id ?? data.settings.defaultScheduleId;
  const found = id ? byId.get(id) : undefined;
  return found ?? data.schedules.find((s) => s.isDefault) ?? null;
}

export function recordOn(
  ctx: MockContext,
  employeeId: EmployeeId,
  date: IsoDate,
): AttendanceRecord | undefined {
  return recordIndexOf(ctx.db.data.attendance).get(dayKey(employeeId, date));
}

export function holidayOn(ctx: MockContext, date: IsoDate): Holiday | undefined {
  return holidayIndexOf(ctx.db.data.holidays).get(date);
}

export function leaveOn(
  ctx: MockContext,
  employeeId: EmployeeId,
  date: IsoDate,
): DayLeaveInfo | null {
  return leaveIndex(ctx).get(dayKey(employeeId, date)) ?? null;
}

export function hasPendingCorrection(
  ctx: MockContext,
  employeeId: EmployeeId,
  date: IsoDate,
): boolean {
  return pendingCorrectionIndexOf(ctx.db.data.corrections).has(dayKey(employeeId, date));
}

/** Evaluate a record's times with the domain rule, in the current context. */
export function evaluateRecord(
  ctx: MockContext,
  record: Pick<AttendanceRecord, 'employeeId' | 'workDate' | 'checkInAt' | 'checkOutAt' | 'zoneId'>,
  schedule: ScheduleSnapshot | null,
): AttendanceEvaluation {
  return evaluateDay(record, schedule, record.zoneId, {
    now: ctx.clock.nowIso(),
    weekendDays: ctx.db.data.settings.weekendDays,
    isHoliday: holidayOn(ctx, record.workDate) !== undefined,
    leavePortion: leaveOn(ctx, record.employeeId, record.workDate)?.portion ?? 0,
  });
}

const freshCache = new WeakMap<AttendanceRecord, { minute: number; record: AttendanceRecord }>();

/**
 * Stored evaluations are final except for an open day (checked in, not out, not yet flagged):
 * its `missingCheckout` flips once the day is over. Re-evaluate those on read, memoized per
 * record and minute.
 */
export function freshen(ctx: MockContext, record: AttendanceRecord): AttendanceRecord {
  if (record.checkInAt === null || record.checkOutAt !== null || record.missingCheckout) {
    return record;
  }
  const minute = minuteOf(ctx);
  const hit = freshCache.get(record);
  if (hit?.minute === minute) return hit.record;
  const evaluation = evaluateRecord(ctx, record, record.schedule);
  const result = evaluation.missingCheckout ? { ...record, ...evaluation } : record;
  freshCache.set(record, { minute, record: result });
  return result;
}

/** Was the employee on the books on `date`? */
export function isEmployedOn(employee: EmployeeRow, date: IsoDate): boolean {
  return (
    employee.dateOfJoining <= date && (employee.dateOfExit === null || employee.dateOfExit >= date)
  );
}

/** The parts of a day shared by `AttendanceDay` and `TeamAttendanceRow`. */
export interface DayView {
  status: AttendanceStatus | null;
  record: AttendanceRecord | null;
  isWorkingDay: boolean;
  holiday: Holiday | null;
  leave: DayLeaveInfo | null;
}

/**
 * One employee's day: the (freshened) record when there is one, else a status derived from
 * the calendar. Future days, days outside employment and today's not-yet-marked working day
 * have no status (`null`). Past working days without a record are ABSENT.
 */
export function dayView(
  ctx: MockContext,
  employee: EmployeeRow,
  date: IsoDate,
  today: IsoDate,
): DayView {
  const stored = recordOn(ctx, employee.id, date);
  const holiday = holidayOn(ctx, date) ?? null;
  const leave = leaveOn(ctx, employee.id, date);
  const schedule = stored?.schedule ?? scheduleFor(ctx, employee, date);
  const working =
    isWorkingDay(date, schedule, ctx.db.data.settings.weekendDays) && holiday === null;
  if (stored) {
    const record = freshen(ctx, stored);
    return { status: record.status, record, isWorkingDay: working, holiday, leave };
  }
  let status: AttendanceStatus | null = null;
  if (date <= today && isEmployedOn(employee, date)) {
    if (leave && leave.portion >= 1) status = AttendanceStatus.ON_LEAVE;
    else if (holiday) status = AttendanceStatus.HOLIDAY;
    else if (!working) status = AttendanceStatus.WEEKLY_OFF;
    else if (date < today) status = AttendanceStatus.ABSENT;
  }
  return { status, record: null, isWorkingDay: working, holiday, leave };
}

export function toAttendanceDay(
  ctx: MockContext,
  employee: EmployeeRow,
  date: IsoDate,
  today: IsoDate,
): AttendanceDay {
  const view = dayView(ctx, employee, date, today);
  const r = view.record;
  return {
    date,
    status: view.status,
    recordId: r?.id ?? null,
    checkInAt: r?.checkInAt ?? null,
    checkOutAt: r?.checkOutAt ?? null,
    workedMinutes: r?.workedMinutes ?? 0,
    lateMinutes: r?.lateMinutes ?? 0,
    earlyDepartureMinutes: r?.earlyDepartureMinutes ?? 0,
    missingCheckout: r?.missingCheckout ?? false,
    isWorkingDay: view.isWorkingDay,
    holiday: view.holiday ? { id: view.holiday.id, name: view.holiday.name } : null,
    leave: view.leave,
    hasPendingCorrection: hasPendingCorrection(ctx, employee.id, date),
  };
}

export function toTeamRow(
  ctx: MockContext,
  employee: EmployeeRow,
  date: IsoDate,
  today: IsoDate,
): TeamAttendanceRow {
  const view = dayView(ctx, employee, date, today);
  const r = view.record;
  return {
    employee: toEmployeeRef(employee),
    department: employee.department,
    designation: employee.designation,
    date,
    status: view.status,
    recordId: r?.id ?? null,
    checkInAt: r?.checkInAt ?? null,
    checkOutAt: r?.checkOutAt ?? null,
    workedMinutes: r?.workedMinutes ?? 0,
    lateMinutes: r?.lateMinutes ?? 0,
    earlyDepartureMinutes: r?.earlyDepartureMinutes ?? 0,
    missingCheckout: r?.missingCheckout ?? false,
    leave: view.leave,
  };
}

export function emptyCounts(): AttendanceCounts {
  return {
    total: 0,
    present: 0,
    late: 0,
    halfDay: 0,
    absent: 0,
    onLeave: 0,
    holiday: 0,
    weeklyOff: 0,
    notMarked: 0,
    earlyDeparture: 0,
    missingCheckout: 0,
  };
}

/** Status counts of a set of rows (chips, stacked bars). */
export function countRows(rows: readonly TeamAttendanceRow[]): AttendanceCounts {
  const counts = emptyCounts();
  for (const row of rows) {
    counts.total += 1;
    switch (row.status) {
      case AttendanceStatus.PRESENT:
        counts.present += 1;
        break;
      case AttendanceStatus.HALF_DAY:
        counts.halfDay += 1;
        break;
      case AttendanceStatus.ABSENT:
        counts.absent += 1;
        break;
      case AttendanceStatus.ON_LEAVE:
        counts.onLeave += 1;
        break;
      case AttendanceStatus.HOLIDAY:
        counts.holiday += 1;
        break;
      case AttendanceStatus.WEEKLY_OFF:
        counts.weeklyOff += 1;
        break;
      case null:
        counts.notMarked += 1;
        break;
    }
    if (row.lateMinutes > 0) counts.late += 1;
    if (row.earlyDepartureMinutes > 0) counts.earlyDeparture += 1;
    if (row.missingCheckout) counts.missingCheckout += 1;
  }
  return counts;
}

/** `VALIDATION_ERROR` on `field` unless `value` is a `YYYY-MM-DD` date. */
export function requireIsoDate(value: unknown, field: string): IsoDate {
  if (typeof value !== 'string' || !isIsoDate(value)) {
    throw mockErrors.validation(field, 'Enter a valid date (YYYY-MM-DD).');
  }
  return value;
}

/** Validate an inclusive range: valid dates, `from ≤ to`, at most {@link MAX_HISTORY_DAYS}. */
export function requireRange(range: { from: unknown; to: unknown }): {
  from: IsoDate;
  to: IsoDate;
} {
  const from = requireIsoDate(range.from, 'from');
  const to = requireIsoDate(range.to, 'to');
  if (to < from) throw mockErrors.of('INVALID_DATE_RANGE', 'The end date is before the start.');
  if (diffDays(to, from) + 1 > MAX_HISTORY_DAYS) {
    throw mockErrors.validation('to', `Pick at most ${String(MAX_HISTORY_DAYS)} days.`);
  }
  return { from, to };
}

/** Every date from `from` to `to`, inclusive. */
export function daysBetween(from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Instant comparison helper for ISO strings that may be null. */
export function isBefore(a: IsoInstant, b: IsoInstant): boolean {
  return new Date(a).getTime() < new Date(b).getTime();
}
