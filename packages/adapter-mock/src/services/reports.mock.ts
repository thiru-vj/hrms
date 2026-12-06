import { sortItems } from '@hrms/data-access';
import type {
  CsvExport,
  ListQuery,
  ReportFilters,
  ReportService,
  ReportSummary,
  ReportSummaryBucket,
  SortAccessors,
  SortSpec,
  SortValue,
} from '@hrms/data-access';
import {
  AttendanceFilter,
  AttendanceStatus,
  Availability,
  EmploymentStatus,
  REPORT_CATALOG,
} from '@hrms/domain';
import type {
  AttendanceMonthlyReportRow,
  AttendanceReportRow,
  AvailabilityReportRow,
  DepartmentReportRow,
  EmployeeId,
  EmployeeReportRow,
  IsoDate,
  JsonValue,
  LeaveUtilizationReportRow,
  Permission,
  ReportDefinition,
  ReportRow,
  ReportType,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import { isIsoMonth, monthOf, monthRange, toCsv } from '@hrms/shared-utils';
import type { CsvColumn } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { hasPermission } from '../engine/guard';
import { filterItems, listItems } from '../engine/query';
import type { Filter } from '../engine/query';
import { monthSummary } from './attendance.mock';
import {
  daysBetween,
  dayView,
  isEmployedOn,
  requireIsoDate,
  requireRange,
  todayIn,
  zoneOf,
} from './attendance.support';

const TEAM: Permission = 'report:read:team';
const ANY: Permission = 'report:read:any';

/** `team`: the actor's direct reports; `org`: everyone. */
type ReportScope = 'team' | 'org';

/** Statuses that count as "on the books" for headcount. */
const HEADCOUNT_STATUSES: readonly string[] = [EmploymentStatus.ACTIVE, EmploymentStatus.ON_NOTICE];

const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  HALF_DAY: 'Half day',
  ABSENT: 'Absent',
  ON_LEAVE: 'On leave',
  HOLIDAY: 'Holiday',
  WEEKLY_OFF: 'Weekly off',
};

const AVAILABILITY_LABEL: Record<Availability, string> = {
  AVAILABLE: 'Available',
  ON_LEAVE: 'On leave',
  HALF_DAY_LEAVE: 'Half-day leave',
  HOLIDAY: 'Holiday',
  WEEKLY_OFF: 'Weekly off',
};

const NO_DEPARTMENT = 'No department';

// ---------------------------------------------------------------------------------------
// Scope and validation
// ---------------------------------------------------------------------------------------

function definitionOf(type: ReportType): ReportDefinition {
  const definition = REPORT_CATALOG.find((d) => d.type === type);
  if (!definition) throw mockErrors.notFound({ reportType: type });
  return definition;
}

/**
 * `org` with `report:read:any`, `team` with `report:read:team`, when the report accepts the
 * permission (the departments report is organization-only). Anything else is `forbidden`.
 */
function scopeOf(ctx: MockContext, definition: ReportDefinition): ReportScope {
  const actor = ctx.requireActor();
  if (definition.permissions.includes(ANY) && hasPermission(actor, ANY)) return 'org';
  if (definition.permissions.includes(TEAM) && hasPermission(actor, TEAM)) return 'team';
  throw mockErrors.forbidden({ permissions: definition.permissions });
}

/** Employees the scope covers (any employment status). */
function employeesInScope(ctx: MockContext, scope: ReportScope): EmployeeRow[] {
  if (scope === 'org') return [...ctx.db.get('employees')];
  const team = ctx.teamMemberIds();
  return ctx.db.query('employees', (e) => team.has(e.id));
}

function requireYear(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 2000 || value > 2100) {
    throw mockErrors.validation('year', 'Enter a leave year between 2000 and 2100.');
  }
  return value;
}

function requireMonth(value: unknown): string {
  if (typeof value !== 'string' || !isIsoMonth(value)) {
    throw mockErrors.validation('month', 'Enter a valid month (YYYY-MM).');
  }
  return value;
}

const byDepartment =
  (departmentId: string | undefined): Filter<EmployeeRow> =>
  (e) =>
    departmentId === undefined || e.department?.id === departmentId;

const byEmployee =
  (employeeId: EmployeeId | undefined): Filter<EmployeeRow> =>
  (e) =>
    employeeId === undefined || e.id === employeeId;

const ratio = (part: number, whole: number): number => (whole > 0 ? part / whole : 0);

/** Fixed-order buckets (zeros kept, so the chart axis never jumps between filters). */
function bucketsOf<K extends string>(
  order: readonly K[],
  labels: Record<K, string>,
  counts: Map<K, number>,
): ReportSummaryBucket[] {
  return order.map((key) => ({ key, label: labels[key], value: counts.get(key) ?? 0 }));
}

/** Buckets by a free-text group (department, leave type), largest first then by label. */
function groupBuckets(values: Iterable<{ key: string; label: string; value: number }>) {
  const map = new Map<string, ReportSummaryBucket>();
  for (const v of values) {
    const hit = map.get(v.key);
    if (hit) hit.value += v.value;
    else map.set(v.key, { ...v });
  }
  return [...map.values()].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

function tally<K>(keys: Iterable<K>): Map<K, number> {
  const counts = new Map<K, number>();
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);
  return counts;
}

// ---------------------------------------------------------------------------------------
// Report builders: one per type. Each builds every matching row (no paging).
// ---------------------------------------------------------------------------------------

interface ReportBuilder<T extends ReportType> {
  rows(ctx: MockContext, filters: ReportFilters<T>, employees: EmployeeRow[]): ReportRow<T>[];
  defaultSort: readonly SortSpec<keyof ReportRow<T> & string>[];
  csv: readonly CsvColumn<ReportRow<T>>[];
  /** File-name suffix after the type, e.g. `2026-12-01_2026-12-31`. */
  period(ctx: MockContext, filters: ReportFilters<T>): string;
  summary(rows: readonly ReportRow<T>[]): Omit<ReportSummary, 'totalRows'>;
}

const employeesReport: ReportBuilder<'employees'> = {
  rows(_ctx, filters, employees) {
    return filterItems(employees, {
      search: { q: filters.q, fields: (e) => [e.fullName, e.employeeCode, e.workEmail] },
      filters: [
        byDepartment(filters.departmentId),
        (e) => filters.designationId === undefined || e.designation?.id === filters.designationId,
        (e) => filters.status === undefined || e.employmentStatus === filters.status,
        (e) => filters.employmentType === undefined || e.employmentType === filters.employmentType,
      ],
    }).map((e): EmployeeReportRow => ({
      employeeCode: e.employeeCode,
      fullName: e.fullName,
      workEmail: e.workEmail,
      department: e.department?.name ?? null,
      designation: e.designation?.title ?? null,
      manager: e.manager?.fullName ?? null,
      employmentType: e.employmentType,
      employmentStatus: e.employmentStatus,
      dateOfJoining: e.dateOfJoining,
      dateOfExit: e.dateOfExit,
    }));
  },
  defaultSort: [{ field: 'fullName', direction: 'asc' }],
  csv: [
    { header: 'Employee code', value: 'employeeCode' },
    { header: 'Name', value: 'fullName' },
    { header: 'Work email', value: 'workEmail' },
    { header: 'Department', value: 'department' },
    { header: 'Designation', value: 'designation' },
    { header: 'Manager', value: 'manager' },
    { header: 'Employment type', value: 'employmentType' },
    { header: 'Status', value: 'employmentStatus' },
    { header: 'Joined', value: 'dateOfJoining' },
    { header: 'Exited', value: 'dateOfExit' },
  ],
  period: (ctx) => ctx.clock.today(),
  summary: (rows) => ({
    title: 'Employees by department',
    unit: 'employees',
    buckets: groupBuckets(
      rows.map((r) => ({
        key: r.department ?? NO_DEPARTMENT,
        label: r.department ?? NO_DEPARTMENT,
        value: 1,
      })),
    ),
  }),
};

/** Does a daily row match a status chip (a stored status or a derived bucket)? */
function attendanceStatusFilter(status: AttendanceFilter | undefined): Filter<AttendanceReportRow> {
  if (status === undefined) return null;
  if (status === AttendanceFilter.LATE) return (r) => r.lateMinutes > 0;
  if (status === AttendanceFilter.NOT_MARKED) return (r) => r.status === null;
  return (r) => r.status === status;
}

const WORKDAY_STATUSES = [
  AttendanceStatus.PRESENT,
  AttendanceStatus.HALF_DAY,
  AttendanceStatus.ABSENT,
  AttendanceStatus.ON_LEAVE,
] as const;

const attendanceReport: ReportBuilder<'attendance'> = {
  rows(ctx, filters, employees) {
    const { from, to } = requireRange(filters);
    const rows: AttendanceReportRow[] = [];
    for (const e of filterItems(employees, {
      filters: [byDepartment(filters.departmentId), byEmployee(filters.employeeId)],
    })) {
      const today = todayIn(ctx, zoneOf(ctx, e));
      const last = to < today ? to : today;
      for (const date of from <= last ? daysBetween(from, last) : []) {
        if (!isEmployedOn(e, date)) continue;
        const view = dayView(ctx, e, date, today);
        const r = view.record;
        rows.push({
          date,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          department: e.department?.name ?? null,
          status: view.status,
          checkInAt: r?.checkInAt ?? null,
          checkOutAt: r?.checkOutAt ?? null,
          workedMinutes: r?.workedMinutes ?? 0,
          lateMinutes: r?.lateMinutes ?? 0,
          earlyDepartureMinutes: r?.earlyDepartureMinutes ?? 0,
          missingCheckout: r?.missingCheckout ?? false,
        });
      }
    }
    return filterItems(rows, { filters: [attendanceStatusFilter(filters.status)] });
  },
  defaultSort: [
    { field: 'date', direction: 'desc' },
    { field: 'fullName', direction: 'asc' },
  ],
  csv: [
    { header: 'Date', value: 'date' },
    { header: 'Employee code', value: 'employeeCode' },
    { header: 'Name', value: 'fullName' },
    { header: 'Department', value: 'department' },
    { header: 'Status', value: 'status' },
    { header: 'Check-in', value: 'checkInAt' },
    { header: 'Check-out', value: 'checkOutAt' },
    { header: 'Worked minutes', value: 'workedMinutes' },
    { header: 'Late minutes', value: 'lateMinutes' },
    { header: 'Early departure minutes', value: 'earlyDepartureMinutes' },
    { header: 'Missing check-out', value: 'missingCheckout' },
  ],
  period: (_ctx, filters) => `${filters.from}_${filters.to}`,
  summary: (rows) => ({
    title: 'Working days by status',
    unit: 'days',
    buckets: bucketsOf(
      WORKDAY_STATUSES,
      ATTENDANCE_STATUS_LABEL,
      tally(rows.flatMap((r) => (r.status ? [r.status] : []))),
    ),
  }),
};

const attendanceMonthlyReport: ReportBuilder<'attendance-monthly'> = {
  rows(ctx, filters, employees) {
    const month = requireMonth(filters.month);
    const { from, to } = monthRange(month);
    return filterItems(employees, {
      filters: [
        byDepartment(filters.departmentId),
        byEmployee(filters.employeeId),
        (e) => e.dateOfJoining <= to && (e.dateOfExit === null || e.dateOfExit >= from),
      ],
    }).map((e): AttendanceMonthlyReportRow => {
      const s = monthSummary(ctx, e, month);
      return {
        month,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        department: e.department?.name ?? null,
        workingDays: s.workingDays,
        present: s.present,
        late: s.late,
        halfDay: s.halfDay,
        absent: s.absent,
        onLeave: s.onLeave,
        totalWorkedMinutes: s.totalWorkedMinutes,
        attendanceRate: s.attendanceRate,
      };
    });
  },
  defaultSort: [{ field: 'fullName', direction: 'asc' }],
  csv: [
    { header: 'Month', value: 'month' },
    { header: 'Employee code', value: 'employeeCode' },
    { header: 'Name', value: 'fullName' },
    { header: 'Department', value: 'department' },
    { header: 'Working days', value: 'workingDays' },
    { header: 'Present', value: 'present' },
    { header: 'Late', value: 'late' },
    { header: 'Half day', value: 'halfDay' },
    { header: 'Absent', value: 'absent' },
    { header: 'On leave', value: 'onLeave' },
    { header: 'Worked minutes', value: 'totalWorkedMinutes' },
    { header: 'Attendance rate', value: (r) => round(r.attendanceRate) },
  ],
  period: (_ctx, filters) => filters.month,
  summary: (rows) => {
    const sum = (read: (r: AttendanceMonthlyReportRow) => number) =>
      rows.reduce((total, r) => total + read(r), 0);
    return {
      title: 'Working days by status',
      unit: 'days',
      buckets: [
        { key: AttendanceStatus.PRESENT, label: 'Present', value: sum((r) => r.present) },
        { key: AttendanceStatus.HALF_DAY, label: 'Half day', value: sum((r) => r.halfDay) },
        { key: AttendanceStatus.ABSENT, label: 'Absent', value: sum((r) => r.absent) },
        { key: AttendanceStatus.ON_LEAVE, label: 'On leave', value: sum((r) => r.onLeave) },
      ],
    };
  },
};

const leaveUtilizationReport: ReportBuilder<'leave-utilization'> = {
  rows(ctx, filters, employees) {
    const year = requireYear(filters.year);
    const byId = new Map(
      filterItems(employees, {
        filters: [byDepartment(filters.departmentId), byEmployee(filters.employeeId)],
      }).map((e) => [e.id, e]),
    );
    return ctx.db
      .query(
        'leaveBalances',
        (b) =>
          b.leaveYear === year &&
          (filters.leaveTypeId === undefined || b.leaveType.id === filters.leaveTypeId),
      )
      .flatMap((b): LeaveUtilizationReportRow[] => {
        const e = byId.get(b.employeeId);
        if (!e) return [];
        const row: LeaveUtilizationReportRow = {
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          department: e.department?.name ?? null,
          leaveType: b.leaveType.name,
          leaveYear: b.leaveYear,
          entitled: b.entitled,
          carriedForward: b.carriedForward,
          adjusted: b.adjusted,
          used: b.used,
          pending: b.pending,
          available: b.available,
          utilization: ratio(b.used, b.entitled + b.carriedForward + b.adjusted),
        };
        return [row];
      });
  },
  defaultSort: [
    { field: 'fullName', direction: 'asc' },
    { field: 'leaveType', direction: 'asc' },
  ],
  csv: [
    { header: 'Employee code', value: 'employeeCode' },
    { header: 'Name', value: 'fullName' },
    { header: 'Department', value: 'department' },
    { header: 'Leave type', value: 'leaveType' },
    { header: 'Leave year', value: 'leaveYear' },
    { header: 'Entitled', value: 'entitled' },
    { header: 'Carried forward', value: 'carriedForward' },
    { header: 'Adjusted', value: 'adjusted' },
    { header: 'Used', value: 'used' },
    { header: 'Pending', value: 'pending' },
    { header: 'Available', value: 'available' },
    { header: 'Utilization', value: (r) => round(r.utilization) },
  ],
  period: (_ctx, filters) => String(filters.year),
  summary: (rows) => ({
    title: 'Leave days used by type',
    unit: 'days',
    buckets: groupBuckets(
      rows.map((r) => ({ key: r.leaveType, label: r.leaveType, value: r.used })),
    ),
  }),
};

const departmentsReport: ReportBuilder<'departments'> = {
  rows(ctx, filters, employees) {
    const date: IsoDate =
      filters.date === undefined ? ctx.clock.today() : requireIsoDate(filters.date, 'date');
    const month = monthOf(date);
    return ctx.db.get('departments').map((d): DepartmentReportRow => {
      const members = employees.filter(
        (e) => e.department?.id === d.id && HEADCOUNT_STATUSES.includes(e.employmentStatus),
      );
      let presentToday = 0;
      let onLeaveToday = 0;
      let attended = 0;
      let workingDays = 0;
      for (const e of members) {
        const today = todayIn(ctx, zoneOf(ctx, e));
        if (isEmployedOn(e, date)) {
          const view = dayView(ctx, e, date, today);
          if (view.record?.checkInAt) presentToday += 1;
          if (view.leave) onLeaveToday += 1;
        }
        const s = monthSummary(ctx, e, month);
        attended += s.present + s.halfDay;
        workingDays += s.workingDays;
      }
      return {
        departmentCode: d.code,
        name: d.name,
        head: d.head?.fullName ?? null,
        headcount: members.length,
        active: members.filter((e) => e.employmentStatus === EmploymentStatus.ACTIVE).length,
        onNotice: members.filter((e) => e.employmentStatus === EmploymentStatus.ON_NOTICE).length,
        presentToday,
        onLeaveToday,
        attendanceRate: ratio(attended, workingDays),
      };
    });
  },
  defaultSort: [{ field: 'name', direction: 'asc' }],
  csv: [
    { header: 'Code', value: 'departmentCode' },
    { header: 'Department', value: 'name' },
    { header: 'Head', value: 'head' },
    { header: 'Headcount', value: 'headcount' },
    { header: 'Active', value: 'active' },
    { header: 'On notice', value: 'onNotice' },
    { header: 'Present', value: 'presentToday' },
    { header: 'On leave', value: 'onLeaveToday' },
    { header: 'Attendance rate (month to date)', value: (r) => round(r.attendanceRate) },
  ],
  period: (ctx, filters) => filters.date ?? ctx.clock.today(),
  summary: (rows) => ({
    title: 'Headcount by department',
    unit: 'employees',
    buckets: groupBuckets(
      rows.map((r) => ({ key: r.departmentCode, label: r.name, value: r.headcount })),
    ),
  }),
};

const AVAILABILITY_ORDER = [
  Availability.AVAILABLE,
  Availability.HALF_DAY_LEAVE,
  Availability.ON_LEAVE,
  Availability.HOLIDAY,
  Availability.WEEKLY_OFF,
] as const;

const availabilityReport: ReportBuilder<'availability'> = {
  rows(ctx, filters, employees) {
    const { from, to } = requireRange(filters);
    const rows: AvailabilityReportRow[] = [];
    for (const e of filterItems(employees, { filters: [byDepartment(filters.departmentId)] })) {
      const today = todayIn(ctx, zoneOf(ctx, e));
      for (const date of daysBetween(from, to)) {
        if (!isEmployedOn(e, date)) continue;
        const view = dayView(ctx, e, date, today);
        let availability: Availability = Availability.AVAILABLE;
        if (view.holiday) availability = Availability.HOLIDAY;
        else if (!view.isWorkingDay) availability = Availability.WEEKLY_OFF;
        else if (view.leave) {
          availability =
            view.leave.portion >= 1 ? Availability.ON_LEAVE : Availability.HALF_DAY_LEAVE;
        }
        rows.push({
          date,
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          department: e.department?.name ?? null,
          availability,
          leaveType: view.leave?.leaveTypeName ?? null,
        });
      }
    }
    return rows;
  },
  defaultSort: [
    { field: 'date', direction: 'asc' },
    { field: 'fullName', direction: 'asc' },
  ],
  csv: [
    { header: 'Date', value: 'date' },
    { header: 'Employee code', value: 'employeeCode' },
    { header: 'Name', value: 'fullName' },
    { header: 'Department', value: 'department' },
    { header: 'Availability', value: 'availability' },
    { header: 'Leave type', value: 'leaveType' },
  ],
  period: (_ctx, filters) => `${filters.from}_${filters.to}`,
  summary: (rows) => ({
    title: 'Employee-days by availability',
    unit: 'days',
    buckets: bucketsOf(
      AVAILABILITY_ORDER,
      AVAILABILITY_LABEL,
      tally(rows.map((r) => r.availability)),
    ),
  }),
};

const BUILDERS: { [T in ReportType]: ReportBuilder<T> } = {
  employees: employeesReport,
  attendance: attendanceReport,
  'attendance-monthly': attendanceMonthlyReport,
  'leave-utilization': leaveUtilizationReport,
  departments: departmentsReport,
  availability: availabilityReport,
};

/** Ratios in the CSV: four decimals (0.9167), not 16. */
function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/** Every row's keys are sortable (rows are flat records of primitives). */
function accessorsOf<T extends object>(rows: readonly T[]): SortAccessors<T, keyof T & string> {
  const first = rows[0];
  if (!first) return {} as SortAccessors<T, keyof T & string>;
  return Object.fromEntries(
    Object.keys(first).map((key) => [key, (row: T) => row[key as keyof T] as SortValue]),
  ) as SortAccessors<T, keyof T & string>;
}

/** Loose callers (URL-driven UIs, untyped REST clients) may send no filters at all. */
function orEmpty<F extends object>(filters: F | undefined): F {
  return filters ?? ({} as F);
}

function toJson(value: unknown): JsonValue {
  return JSON.parse(JSON.stringify(value ?? null)) as JsonValue;
}

/**
 * `reports` in demo mode (B24). Every figure is computed from the DB tables with the same
 * read model as the attendance and leave services (`attendance.support.ts`, `monthSummary`,
 * the stored leave balances). Managers (`report:read:team`) see their direct reports only;
 * admins (`report:read:any`) the organization; staff are `forbidden`. The departments
 * report is organization-only.
 */
export function createReportService(ctx: MockContext): ReportService {
  function build<T extends ReportType>(type: T, filters: ReportFilters<T>) {
    const definition = definitionOf(type);
    const scope = scopeOf(ctx, definition);
    const builder = BUILDERS[type] as ReportBuilder<T>;
    const safeFilters = orEmpty(filters);
    const rows = builder.rows(ctx, safeFilters, employeesInScope(ctx, scope));
    return { definition, scope, builder, rows, filters: safeFilters };
  }

  return {
    run<T extends ReportType>(
      type: T,
      filters: ReportFilters<T>,
      query: ListQuery<keyof ReportRow<T> & string> = {},
    ) {
      const { builder, rows } = build(type, filters);
      return Promise.resolve(
        listItems<ReportRow<T>, keyof ReportRow<T> & string>(rows, query, {
          accessors: accessorsOf(rows),
          defaultSort: builder.defaultSort,
        }),
      );
    },

    summary<T extends ReportType>(type: T, filters: ReportFilters<T>) {
      const { builder, rows } = build(type, filters);
      return Promise.resolve({ ...builder.summary(rows), totalRows: rows.length });
    },

    exportCsv<T extends ReportType>(type: T, filters: ReportFilters<T>) {
      const { definition, scope, builder, rows, filters: safe } = build(type, filters);
      // Every matching row (not one page), in the report's default order.
      const ordered = sortItems(rows, builder.defaultSort, accessorsOf(rows));
      const filename = `${type}_${builder.period(ctx, safe)}.csv`;
      const content = toCsv(ordered, builder.csv, { bom: true, escapeFormulas: true });
      ctx.audit({
        action: 'REPORT_EXPORTED',
        entityType: 'REPORT',
        entityId: type,
        entityLabel: `${definition.title} · ${filename}`,
        changes: [
          { field: 'filters', before: null, after: toJson(safe) },
          { field: 'scope', before: null, after: scope },
          { field: 'rows', before: null, after: rows.length },
        ],
      });
      const result: CsvExport = { filename, mimeType: 'text/csv', content };
      return Promise.resolve(result);
    },
  };
}
