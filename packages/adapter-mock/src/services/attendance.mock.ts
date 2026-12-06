import type {
  AttendanceBoard,
  AttendanceRowSortField,
  AttendanceService,
  CheckInOutInput,
  DateRange,
  OrganizationAttendanceQuery,
  TeamAttendanceQuery,
} from '@hrms/data-access';
import {
  AttendanceFilter,
  AttendanceSource,
  AttendanceStatus,
  asAttendanceRecordId,
  isWorkingDay,
  validateCheckIn,
  validateCheckOut,
  workDateFor,
} from '@hrms/domain';
import type {
  AttendanceRecord,
  EmployeeId,
  IsoDate,
  IsoMonth,
  MonthAttendanceSummary,
  TeamAttendanceRow,
  TodayAttendance,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import { addDays, isIsoMonth, localTimeToMinutes, monthRange } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import type { Actor } from '../engine/actor';
import { mockErrors } from '../engine/errors';
import { filterItems, listItems } from '../engine/query';
import type { Filter } from '../engine/query';
import {
  countRows,
  daysBetween,
  dayView,
  evaluateRecord,
  freshen,
  holidayOn,
  isEmployedOn,
  leaveOn,
  recordOn,
  requireIsoDate,
  requireRange,
  scheduleFor,
  snapshotOf,
  toAttendanceDay,
  toTeamRow,
  todayIn,
  zoneOf,
} from './attendance.support';

const SELF = 'attendance:self';
const TEAM = 'attendance:read:team';
const ANY = 'attendance:read:any';

/** The signed-in actor's employee row; users without one have no attendance. */
function requireSelfEmployee(ctx: MockContext): { actor: Actor; employee: EmployeeRow } {
  const actor = ctx.requirePermission(SELF);
  if (!actor.employee) throw mockErrors.forbidden({ reason: 'NO_EMPLOYEE_PROFILE' });
  return { actor, employee: actor.employee };
}

/** Another employee's row when the actor may see their attendance; else `not_found`. */
function requireVisibleEmployee(ctx: MockContext, employeeId: EmployeeId): EmployeeRow {
  ctx.requireVisible(employeeId, { teamPerm: TEAM, anyPerm: ANY, selfPerm: SELF });
  const employee = ctx.db.findById('employees', employeeId);
  if (!employee) throw mockErrors.notFound({ employeeId });
  return employee;
}

function history(ctx: MockContext, employee: EmployeeRow, range: DateRange) {
  const { from, to } = requireRange(range);
  const today = todayIn(ctx, zoneOf(ctx, employee));
  return daysBetween(from, to).map((date) => toAttendanceDay(ctx, employee, date, today));
}

/**
 * Month counts for one employee, over the days up to and including today.
 * Exported for the reports mock (B24 monthly attendance and department rates).
 */
export function monthSummary(
  ctx: MockContext,
  employee: EmployeeRow,
  month: IsoMonth,
): MonthAttendanceSummary {
  if (typeof month !== 'string' || !isIsoMonth(month)) {
    throw mockErrors.validation('month', 'Enter a valid month (YYYY-MM).');
  }
  const today = todayIn(ctx, zoneOf(ctx, employee));
  const { from, to } = monthRange(month);
  const last = to < today ? to : today;
  const summary: MonthAttendanceSummary = {
    employeeId: employee.id,
    month,
    workingDays: 0,
    present: 0,
    late: 0,
    halfDay: 0,
    absent: 0,
    onLeave: 0,
    holidays: 0,
    weeklyOff: 0,
    earlyDepartures: 0,
    missingCheckouts: 0,
    totalWorkedMinutes: 0,
    averageWorkedMinutes: 0,
    attendanceRate: 0,
  };
  let workedDays = 0;
  for (const date of from <= last ? daysBetween(from, last) : []) {
    if (!isEmployedOn(employee, date)) continue;
    const view = dayView(ctx, employee, date, today);
    if (view.isWorkingDay) summary.workingDays += 1;
    switch (view.status) {
      case AttendanceStatus.PRESENT:
        summary.present += 1;
        break;
      case AttendanceStatus.HALF_DAY:
        summary.halfDay += 1;
        break;
      case AttendanceStatus.ABSENT:
        summary.absent += 1;
        break;
      case AttendanceStatus.ON_LEAVE:
        summary.onLeave += 1;
        break;
      case AttendanceStatus.HOLIDAY:
        summary.holidays += 1;
        break;
      case AttendanceStatus.WEEKLY_OFF:
        summary.weeklyOff += 1;
        break;
      case null:
        break;
    }
    const r = view.record;
    if (r) {
      if (r.lateMinutes > 0) summary.late += 1;
      if (r.earlyDepartureMinutes > 0) summary.earlyDepartures += 1;
      if (r.missingCheckout) summary.missingCheckouts += 1;
      if (r.workedMinutes > 0) {
        summary.totalWorkedMinutes += r.workedMinutes;
        workedDays += 1;
      }
    }
  }
  summary.averageWorkedMinutes =
    workedDays > 0 ? Math.round(summary.totalWorkedMinutes / workedDays) : 0;
  summary.attendanceRate =
    summary.workingDays > 0 ? (summary.present + summary.halfDay) / summary.workingDays : 0;
  return summary;
}

const ROW_ACCESSORS = {
  employeeName: (r: TeamAttendanceRow) => r.employee.fullName,
  employeeCode: (r: TeamAttendanceRow) => r.employee.employeeCode,
  department: (r: TeamAttendanceRow) => r.department?.name ?? null,
  status: (r: TeamAttendanceRow) => r.status,
  checkInAt: (r: TeamAttendanceRow) => r.checkInAt,
  checkOutAt: (r: TeamAttendanceRow) => r.checkOutAt,
  workedMinutes: (r: TeamAttendanceRow) => r.workedMinutes,
  lateMinutes: (r: TeamAttendanceRow) => r.lateMinutes,
} satisfies Record<AttendanceRowSortField, (r: TeamAttendanceRow) => unknown>;

/** Does a row match a status chip (a stored status or a derived bucket)? */
function statusFilter(status: AttendanceFilter | undefined): Filter<TeamAttendanceRow> {
  if (status === undefined) return null;
  if (status === AttendanceFilter.LATE) return (r) => r.lateMinutes > 0;
  if (status === AttendanceFilter.NOT_MARKED) return (r) => r.status === null;
  return (r) => r.status === status;
}

/**
 * Team / organization board: one row per employee on the books on `date`. Counts cover the
 * searched (and department-filtered) population before the status chip is applied.
 */
function board(
  ctx: MockContext,
  employees: readonly EmployeeRow[],
  query: TeamAttendanceQuery,
): AttendanceBoard {
  const date = requireIsoDate(query.date, 'date');
  const orgZone = ctx.db.data.organization.timeZone;
  const rows = employees
    .filter((e) => isEmployedOn(e, date))
    .map((e) => toTeamRow(ctx, e, date, todayIn(ctx, e.timeZone ?? orgZone)));
  const population = filterItems(rows, {
    search: {
      q: query.q,
      fields: (r) => [r.employee.fullName, r.employee.employeeCode, r.department?.name],
    },
  });
  const page = listItems<TeamAttendanceRow, AttendanceRowSortField>(population, query, {
    filters: [statusFilter(query.status)],
    accessors: ROW_ACCESSORS,
    defaultSort: [{ field: 'employeeName', direction: 'asc' }],
  });
  return { ...page, date, counts: countRows(population) };
}

/** The open record of an overnight shift that started yesterday, if still within its window. */
function openOvernightRecord(
  ctx: MockContext,
  employee: EmployeeRow,
  workDate: IsoDate,
): AttendanceRecord | undefined {
  const previous = recordOn(ctx, employee.id, addDays(workDate, -1));
  const s = previous?.schedule;
  if (!previous || !s || previous.checkInAt === null || previous.checkOutAt !== null) return;
  const crossesMidnight = localTimeToMinutes(s.endTime) <= localTimeToMinutes(s.startTime);
  return crossesMidnight && !freshen(ctx, previous).missingCheckout ? previous : undefined;
}

/**
 * `attendance` in demo mode (B18 self, B19 team / organization). Rules come from
 * `@hrms/domain`; the read model and its memoization live in `attendance.support.ts`.
 */
export function createAttendanceService(ctx: MockContext): AttendanceService {
  return {
    today() {
      const { employee } = requireSelfEmployee(ctx);
      const zone = zoneOf(ctx, employee);
      const date = todayIn(ctx, zone);
      const stored = recordOn(ctx, employee.id, date) ?? openOvernightRecord(ctx, employee, date);
      const record = stored ? freshen(ctx, stored) : null;
      const schedule = scheduleFor(ctx, employee, date);
      const holiday = holidayOn(ctx, date) ?? null;
      const result: TodayAttendance = {
        date,
        zoneId: zone,
        serverNow: ctx.clock.nowIso(),
        record,
        schedule: record?.schedule ?? (schedule ? snapshotOf(schedule) : null),
        isWorkingDay:
          isWorkingDay(date, schedule, ctx.db.data.settings.weekendDays) && holiday === null,
        holiday: holiday ? { id: holiday.id, name: holiday.name } : null,
        leave: leaveOn(ctx, employee.id, date),
        canCheckIn: !record?.checkInAt,
        canCheckOut: record?.checkInAt != null && record.checkOutAt === null,
      };
      return Promise.resolve(result);
    },

    checkIn(input?: CheckInOutInput) {
      const { employee } = requireSelfEmployee(ctx);
      const zone = zoneOf(ctx, employee);
      const now = ctx.clock.nowIso();
      const workDate = workDateFor(now, zone);
      const existing = recordOn(ctx, employee.id, workDate);
      validateCheckIn(existing);
      const schedule = scheduleFor(ctx, employee, workDate);
      const times = {
        employeeId: employee.id,
        workDate,
        checkInAt: now,
        checkOutAt: null,
        zoneId: zone,
      };
      const snapshot = existing?.schedule ?? (schedule ? snapshotOf(schedule) : null);
      const evaluation = evaluateRecord(ctx, times, snapshot);
      const source = input?.source ?? AttendanceSource.WEB;
      return Promise.resolve(
        ctx.transaction(() => {
          const after = existing
            ? ctx.db.update('attendance', existing.id, {
                ...times,
                ...evaluation,
                schedule: snapshot,
                source,
              })
            : ctx.db.insert('attendance', {
                id: asAttendanceRecordId(ctx.ids.next('att')),
                ...times,
                ...evaluation,
                schedule: snapshot,
                source,
                version: 1,
              });
          ctx.audit({
            action: 'ATTENDANCE_CHECKED_IN',
            entityType: 'ATTENDANCE_RECORD',
            entityId: after.id,
            entityLabel: `${employee.employeeCode} · ${workDate}`,
            before: existing ?? null,
            after,
          });
          return after;
        }),
      );
    },

    checkOut() {
      const { employee } = requireSelfEmployee(ctx);
      const zone = zoneOf(ctx, employee);
      const now = ctx.clock.nowIso();
      const workDate = workDateFor(now, zone);
      const existing =
        recordOn(ctx, employee.id, workDate) ?? openOvernightRecord(ctx, employee, workDate);
      validateCheckOut(existing, now);
      if (!existing) throw mockErrors.of('NOT_CHECKED_IN');
      const evaluation = evaluateRecord(ctx, { ...existing, checkOutAt: now }, existing.schedule);
      return Promise.resolve(
        ctx.transaction(() => {
          // The source stays the check-in's channel.
          const after = ctx.db.update('attendance', existing.id, {
            checkOutAt: now,
            ...evaluation,
          });
          ctx.audit({
            action: 'ATTENDANCE_CHECKED_OUT',
            entityType: 'ATTENDANCE_RECORD',
            entityId: after.id,
            entityLabel: `${employee.employeeCode} · ${after.workDate}`,
            before: existing,
            after,
          });
          return after;
        }),
      );
    },

    myHistory(range) {
      const { employee } = requireSelfEmployee(ctx);
      return Promise.resolve(history(ctx, employee, range));
    },

    monthSummary(month) {
      const { employee } = requireSelfEmployee(ctx);
      return Promise.resolve(monthSummary(ctx, employee, month));
    },

    employeeHistory(employeeId, range) {
      return Promise.resolve(history(ctx, requireVisibleEmployee(ctx, employeeId), range));
    },

    employeeMonthSummary(employeeId, month) {
      return Promise.resolve(monthSummary(ctx, requireVisibleEmployee(ctx, employeeId), month));
    },

    team(query) {
      ctx.requirePermission(TEAM);
      const ids = ctx.teamMemberIds();
      const members = ctx.db.query('employees', (e) => ids.has(e.id));
      return Promise.resolve(board(ctx, members, query));
    },

    organization(query: OrganizationAttendanceQuery) {
      ctx.requirePermission(ANY);
      const employees = ctx.db.query(
        'employees',
        (e) => query.departmentId === undefined || e.department?.id === query.departmentId,
      );
      return Promise.resolve(board(ctx, employees, query));
    },
  };
}
