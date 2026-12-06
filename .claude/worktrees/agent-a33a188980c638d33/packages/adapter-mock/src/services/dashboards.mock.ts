import type { DashboardService } from '@hrms/data-access';
import { AbsenceReason, AttendanceStatus, LeaveStatus } from '@hrms/domain';
import type {
  AbsenteeRow,
  AdminDashboard,
  AttendanceTrendPoint,
  DepartmentHeadcount,
  IsoDate,
  LeaveByType,
  LeaveUtilization,
  ManagerDashboard,
  StaffDashboard,
  TeamAttendanceRow,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import { addDays, isWeekendDay, isoWeekday, monthOf, monthRange } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { hasPermission } from '../engine/guard';
import { toEmployeeSummary } from '../engine/views';
import { createApprovalService } from './approvals.mock';
import { createAttendanceService } from './attendance.mock';
import {
  countRows,
  daysBetween,
  holidayOn,
  isEmployedOn,
  toTeamRow,
  todayIn,
  zoneOf,
} from './attendance.support';
import { createAuditService } from './audit.mock';
import { createCorrectionService } from './corrections.mock';
import { createHolidayService } from './holidays.mock';
import { createLeaveService } from './leave.mock';
import { leaveYearFor } from './leave.shared';
import { createNotificationService } from './notifications.mock';

/** Days in the admin trend and the manager trend (calendar days before today). */
export const ADMIN_TREND_DAYS = 30;
export const MANAGER_TREND_DAYS = 14;
/** Manager "upcoming team leave" window (doc 08 §3), today included. */
export const UPCOMING_LEAVE_DAYS = 14;
/** Staff "upcoming holidays" window and list length. */
const HOLIDAY_WINDOW_DAYS = 90;
const LIST_PREVIEW = 5;
const RECENT_ACTIVITY = 5;

/** Counts as headcount: active and on-notice employees (same rule as departments). */
function isCurrentEmployee(e: Pick<EmployeeRow, 'employmentStatus'>): boolean {
  return e.employmentStatus === 'ACTIVE' || e.employmentStatus === 'ON_NOTICE';
}

/** Monday–Sunday week containing `date`. */
export function weekOf(date: IsoDate): { from: IsoDate; to: IsoDate } {
  const from = addDays(date, 1 - isoWeekday(date));
  return { from, to: addDays(from, 6) };
}

/**
 * `dashboards` in demo mode (B23). Each method returns one view model (doc 08 §3).
 *
 * The numbers come from the same code paths as the pages they summarize, so they agree:
 * - attendance rows use the shared read model (`attendance.support.ts`), like the
 *   team and organization boards;
 * - the other parts call the raw (already implemented) mock services with the caller's
 *   own permissions: approvals queue, corrections review queue, leave calendar, my
 *   requests and balances, holidays, notifications and the audit feed.
 */
export function createDashboardService(ctx: MockContext): DashboardService {
  const attendance = createAttendanceService(ctx);
  const leave = createLeaveService(ctx);
  const approvals = createApprovalService(ctx);
  const corrections = createCorrectionService(ctx);
  const holidays = createHolidayService(ctx);
  const notifications = createNotificationService(ctx);
  const audit = createAuditService(ctx);

  const orgToday = (): IsoDate => todayIn(ctx, ctx.db.data.organization.timeZone);

  /** Board rows for `employees` on `date` (only those on the books that day). */
  const rowsOn = (employees: readonly EmployeeRow[], date: IsoDate): TeamAttendanceRow[] => {
    const orgZone = ctx.db.data.organization.timeZone;
    return employees
      .filter((e) => isEmployedOn(e, date))
      .map((e) => toTeamRow(ctx, e, date, todayIn(ctx, e.timeZone ?? orgZone)));
  };

  /** One point per organization working day in the `days` calendar days before today. */
  const trend = (employees: readonly EmployeeRow[], days: number): AttendanceTrendPoint[] => {
    const today = orgToday();
    const weekend = ctx.db.data.settings.weekendDays;
    return daysBetween(addDays(today, -days), addDays(today, -1))
      .filter((date) => !isWeekendDay(date, weekend) && holidayOn(ctx, date) === undefined)
      .map((date) => {
        const counts = countRows(rowsOn(employees, date));
        return {
          date,
          // Half days attended count as present in the trend (the KPI tiles follow the board chips).
          present: counts.present + counts.halfDay,
          late: counts.late,
          absent: counts.absent,
          onLeave: counts.onLeave,
        };
      });
  };

  return {
    async staff() {
      const actor = ctx.requirePermission('employee:read:self');
      const employee = actor.employee;
      if (!employee) throw mockErrors.forbidden({ reason: 'NO_EMPLOYEE_PROFILE' });
      const today = todayIn(ctx, zoneOf(ctx, employee));
      const [todayAttendance, monthSummary, balances, recent, pending, upcoming, latest, unread] =
        await Promise.all([
          attendance.today(),
          attendance.monthSummary(monthOf(today)),
          leave.myBalances(),
          leave.myRequests({
            size: LIST_PREVIEW,
            sort: [{ field: 'submittedAt', direction: 'desc' }],
          }),
          leave.myRequests({ size: 1, status: LeaveStatus.PENDING }),
          holidays.range(today, addDays(today, HOLIDAY_WINDOW_DAYS)),
          notifications.list({ limit: LIST_PREVIEW }),
          notifications.unreadCount(),
        ]);
      const view: StaffDashboard = {
        date: today,
        generatedAt: ctx.clock.nowIso(),
        profile: toEmployeeSummary(employee),
        today: todayAttendance,
        monthSummary,
        balances,
        recentRequests: recent.items,
        pendingRequestCount: pending.page.totalElements,
        upcomingHolidays: upcoming.slice(0, LIST_PREVIEW),
        latestNotifications: latest.items,
        unreadNotifications: unread,
      };
      return view;
    },

    async manager() {
      const actor = ctx.requirePermission('employee:read:team');
      const today = orgToday();
      const teamIds = ctx.teamMemberIds();
      const team = ctx.db.query('employees', (e) => teamIds.has(e.id));
      const teamToday = countRows(rowsOn(team, today));
      const week = weekOf(today);
      const canApprove = hasPermission(actor, 'leave:approve');
      const canReview = hasPermission(actor, 'attendance:correction:review');
      const canCalendar = hasPermission(actor, 'leave:read:team');
      const [pendingApprovals, queue, pendingCorrections, upcoming, thisWeek] = await Promise.all([
        canApprove ? approvals.pendingCount() : 0,
        canApprove ? approvals.pending({ size: LIST_PREVIEW }) : null,
        canReview
          ? corrections
              .list({ scope: 'review', status: 'PENDING', size: 1 })
              .then((p) => p.page.totalElements)
          : 0,
        canCalendar
          ? leave.calendar({
              from: today,
              to: addDays(today, UPCOMING_LEAVE_DAYS - 1),
              scope: 'team',
            })
          : null,
        canCalendar ? leave.calendar({ ...week, scope: 'team' }) : null,
      ]);
      const view: ManagerDashboard = {
        date: today,
        generatedAt: ctx.clock.nowIso(),
        kpis: {
          teamSize: teamToday.total,
          present: teamToday.present,
          absent: teamToday.absent,
          onLeave: teamToday.onLeave,
          late: teamToday.late,
          pendingApprovals,
          pendingCorrections,
        },
        teamToday,
        upcomingTeamLeaves: upcoming?.entries ?? [],
        approvalQueue: queue?.items ?? [],
        week,
        offThisWeek: thisWeek?.entries ?? [],
        attendanceTrend: trend(team, MANAGER_TREND_DAYS),
      };
      return view;
    },

    async admin() {
      const actor = ctx.requirePermission('employee:read:any');
      const today = orgToday();
      const employees = ctx.db.get('employees');
      const month = monthRange(monthOf(today));
      const inMonth = (date: IsoDate | null) =>
        date !== null && date >= month.from && date <= month.to;

      // Org attendance today: the organization board's rows and counts.
      const todayRows = rowsOn(employees, today);
      const todayCounts = countRows(todayRows);
      const departmentOf = new Map(employees.map((e) => [e.id, e.department]));
      const absenteesToday: AbsenteeRow[] = todayRows.flatMap((row) => {
        let reason: AbsenceReason;
        if (row.status === AttendanceStatus.ABSENT) reason = AbsenceReason.ABSENT;
        else if (row.status === AttendanceStatus.ON_LEAVE) reason = AbsenceReason.ON_LEAVE;
        else if (row.status === null) reason = AbsenceReason.NOT_CHECKED_IN;
        else return [];
        const department = departmentOf.get(row.employee.id) ?? null;
        return [
          {
            employee: row.employee,
            departmentId: department?.id ?? null,
            departmentName: department?.name ?? null,
            reason,
            leaveTypeName: row.leave?.leaveTypeName ?? null,
          },
        ];
      });
      absenteesToday.sort(
        (a, b) =>
          a.reason.localeCompare(b.reason) ||
          a.employee.fullName.localeCompare(b.employee.fullName),
      );

      // Headcount by department (current employees, like `departments.memberCount`).
      const headcounts = new Map<string, number>();
      for (const e of employees) {
        if (e.department && isCurrentEmployee(e)) {
          headcounts.set(e.department.id, (headcounts.get(e.department.id) ?? 0) + 1);
        }
      }
      const departmentHeadcount: DepartmentHeadcount[] = ctx.db
        .query('departments', (d) => d.status === 'ACTIVE' || headcounts.has(d.id))
        .map((d) => ({
          department: { id: d.id, code: d.code, name: d.name },
          headcount: headcounts.get(d.id) ?? 0,
        }))
        .sort(
          (a, b) => b.headcount - a.headcount || a.department.name.localeCompare(b.department.name),
        );

      // Leave this leave year: approved days by type, and utilization of the balances.
      const leaveYear = leaveYearFor(ctx, today);
      const byType = new Map<string, LeaveByType>();
      const typeOrder = new Map<string, number>(ctx.db.get('leaveTypes').map((t, i) => [t.id, i]));
      for (const t of ctx.db.get('leaveTypes')) {
        if (t.status === 'ACTIVE') {
          byType.set(t.id, { leaveTypeId: t.id, name: t.name, days: 0, requests: 0 });
        }
      }
      let pendingLeave = 0;
      for (const r of ctx.db.get('leaveRequests')) {
        if (r.status === LeaveStatus.PENDING) pendingLeave += 1;
        if (r.status !== LeaveStatus.APPROVED || leaveYearFor(ctx, r.startDate) !== leaveYear) {
          continue;
        }
        const entry = byType.get(r.leaveType.id) ?? {
          leaveTypeId: r.leaveType.id,
          name: r.leaveType.name,
          days: 0,
          requests: 0,
        };
        entry.days += r.totalDays;
        entry.requests += 1;
        byType.set(r.leaveType.id, entry);
      }
      const utilization = new Map<string, LeaveUtilization>();
      for (const b of ctx.db.get('leaveBalances')) {
        if (b.leaveYear !== leaveYear || !b.requiresBalance) continue;
        const entry = utilization.get(b.leaveType.id) ?? {
          leaveTypeId: b.leaveType.id,
          name: b.leaveType.name,
          entitled: 0,
          used: 0,
          utilization: 0,
        };
        entry.entitled += b.entitled + b.carriedForward + b.adjusted;
        entry.used += b.used;
        utilization.set(b.leaveType.id, entry);
      }
      const byOrder = (a: { leaveTypeId: string }, b: { leaveTypeId: string }) =>
        (typeOrder.get(a.leaveTypeId) ?? 0) - (typeOrder.get(b.leaveTypeId) ?? 0);

      const canApprove = hasPermission(actor, 'leave:approve');
      const canAudit = hasPermission(actor, 'audit:read');
      const [pendingAdminApprovals, activity] = await Promise.all([
        canApprove ? approvals.pendingCount() : 0,
        canAudit ? audit.list({ limit: RECENT_ACTIVITY }) : null,
      ]);

      const count = (status: EmployeeRow['employmentStatus'][]) =>
        employees.filter((e) => status.includes(e.employmentStatus)).length;

      const view: AdminDashboard = {
        date: today,
        generatedAt: ctx.clock.nowIso(),
        kpis: {
          totalEmployees: employees.length,
          activeEmployees: count(['ACTIVE']),
          onNoticeEmployees: count(['ON_NOTICE']),
          inactiveEmployees: count(['INACTIVE', 'TERMINATED']),
          joinersThisMonth: employees.filter((e) => inMonth(e.dateOfJoining)).length,
          leaversThisMonth: employees.filter((e) => inMonth(e.dateOfExit)).length,
          presentToday: todayCounts.present,
          absentToday: todayCounts.absent,
          onLeaveToday: todayCounts.onLeave,
          pendingLeave,
          pendingAdminApprovals,
        },
        todayCounts,
        attendanceTrend: trend(employees, ADMIN_TREND_DAYS),
        departmentHeadcount,
        leaveByType: [...byType.values()].sort(byOrder),
        leaveUtilization: [...utilization.values()]
          .map((u) => ({ ...u, utilization: u.entitled > 0 ? u.used / u.entitled : 0 }))
          .sort(byOrder),
        absenteesToday,
        recentActivity: activity?.items ?? [],
      };
      return view;
    },
  };
}
