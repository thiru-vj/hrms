'use client';

import type { ReportFilters } from '@hrms/data-access';
import {
  ATTENDANCE_FILTERS,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  type AttendanceMonthlyReportRow,
  type AttendanceReportRow,
  type AvailabilityReportRow,
  type DepartmentId,
  type DepartmentReportRow,
  type DesignationId,
  type EmployeeId,
  type EmployeeReportRow,
  type IsoDate,
  type LeaveTypeId,
  type LeaveUtilizationReportRow,
  type ReportRow,
  type ReportType,
} from '@hrms/domain';
import {
  addDays,
  addMonths,
  formatDate,
  formatDuration,
  formatNumber,
  formatPercent,
  formatTime,
  isIsoDate,
  isIsoMonth,
  monthOf,
  monthRange,
  yearOf,
} from '@hrms/shared-utils';
import type { ReactNode } from 'react';
import {
  FilterDateRange,
  FilterSelect,
  badgeColumn,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import {
  enumFilter,
  textFilter,
  type FilterDefs,
  type FilterValues,
  type ListQueryConfig,
  type ListQueryStateResult,
} from '@/shared/hooks';
import {
  ATTENDANCE_FILTER_OPTIONS,
  ATTENDANCE_STATUS_STYLE,
  AVAILABILITY_STYLE,
  EMPLOYMENT_STATUS_OPTIONS,
  EMPLOYMENT_STATUS_STYLE,
  EMPLOYMENT_TYPE_LABEL,
  EMPLOYMENT_TYPE_OPTIONS,
  NOT_MARKED_STYLE,
  styleMap,
} from '../lib/labels';
import {
  DateFilter,
  DepartmentFilter,
  DesignationFilter,
  EmployeeFilter,
  LeaveTypeFilter,
  RequiredSelect,
} from './ReportFilters';

/** What a report view needs besides its type: URL contract, port filters, columns, controls. */
export interface ReportSpec<T extends ReportType, F extends FilterDefs> {
  type: T;
  /** URL filters (module scope: stable identity for `useListQueryState`). */
  config: ListQueryConfig<string, F>;
  /** URL values → port filters. `today` (viewer zone) fills date defaults. */
  toFilters: (values: FilterValues<F>, today: IsoDate) => ReportFilters<T>;
  columns: (timeZone: string) => DataTableColumnDef<ReportRow<T>>[];
  rowId: (row: ReportRow<T>) => string;
  /** Shown when the report takes a free-text search (`q`). */
  searchPlaceholder?: string;
  renderFilters: (props: ReportFilterProps<T, F>) => ReactNode;
}

export interface ReportFilterProps<T extends ReportType, F extends FilterDefs> {
  /** The effective port filters (URL values with defaults applied). */
  filters: ReportFilters<T>;
  state: ListQueryStateResult<string, F>;
  today: IsoDate;
}

const validDate = (value: string | undefined, fallback: IsoDate): IsoDate =>
  value !== undefined && isIsoDate(value) ? value : fallback;

function numberColumn<R extends object>(
  id: keyof R & string,
  header: string,
  format: (value: number) => string = (v) => formatNumber(v),
): DataTableColumnDef<R> {
  return textColumn<R>({
    id,
    header,
    accessor: (row) => format(row[id] as number),
    meta: { align: 'right', cellClassName: 'tabular-nums' },
  });
}

const nameColumn = <R extends { fullName: string; employeeCode: string }>() =>
  textColumn<R>({
    id: 'fullName',
    header: 'Employee',
    accessor: (r) => r.fullName,
    enableHiding: false,
    meta: { cellClassName: 'font-medium' },
  });

const codeColumn = <R extends { employeeCode: string }>() =>
  textColumn<R>({ id: 'employeeCode', header: 'Code', accessor: (r) => r.employeeCode });

const departmentColumn = <R extends { department: string | null }>() =>
  textColumn<R>({ id: 'department', header: 'Department', accessor: (r) => r.department });

const calendarDateColumn = <R extends { date: IsoDate }>() =>
  dateColumn<R>({ id: 'date', header: 'Date', accessor: (r) => r.date, enableHiding: false });

const dateRangeControl = (
  state: { setFilters: (patch: { from?: string | null; to?: string | null }) => void },
  filters: { from: IsoDate; to: IsoDate },
) => (
  <FilterDateRange
    label="Date range"
    value={{ from: filters.from, to: filters.to }}
    onChange={(range) => {
      state.setFilters({ from: range.from ?? null, to: range.to ?? range.from ?? null });
    }}
  />
);

// ---------------------------------------------------------------------------------------

const EMPLOYEES_CONFIG = {
  defaultSort: [{ field: 'fullName', direction: 'asc' }],
  filters: {
    departmentId: textFilter(),
    designationId: textFilter(),
    status: enumFilter(EMPLOYMENT_STATUSES),
    employmentType: enumFilter(EMPLOYMENT_TYPES),
  },
} satisfies ListQueryConfig;

export const employeesSpec: ReportSpec<'employees', typeof EMPLOYEES_CONFIG.filters> = {
  type: 'employees',
  config: EMPLOYEES_CONFIG,
  searchPlaceholder: 'Search name, code or email',
  toFilters: (v) => ({
    ...(v.q ? { q: v.q } : {}),
    ...(v.departmentId ? { departmentId: v.departmentId as DepartmentId } : {}),
    ...(v.designationId ? { designationId: v.designationId as DesignationId } : {}),
    ...(v.status ? { status: v.status } : {}),
    ...(v.employmentType ? { employmentType: v.employmentType } : {}),
  }),
  columns: () => [
    nameColumn<EmployeeReportRow>(),
    codeColumn<EmployeeReportRow>(),
    textColumn<EmployeeReportRow>({
      id: 'workEmail',
      header: 'Work email',
      accessor: (r) => r.workEmail,
    }),
    departmentColumn<EmployeeReportRow>(),
    textColumn<EmployeeReportRow>({
      id: 'designation',
      header: 'Designation',
      accessor: (r) => r.designation,
    }),
    textColumn<EmployeeReportRow>({ id: 'manager', header: 'Manager', accessor: (r) => r.manager }),
    textColumn<EmployeeReportRow>({
      id: 'employmentType',
      header: 'Type',
      accessor: (r) => EMPLOYMENT_TYPE_LABEL[r.employmentType],
    }),
    badgeColumn<EmployeeReportRow, EmployeeReportRow['employmentStatus']>({
      id: 'employmentStatus',
      header: 'Status',
      accessor: (r) => r.employmentStatus,
      ...styleMap(EMPLOYMENT_STATUS_STYLE),
    }),
    dateColumn<EmployeeReportRow>({
      id: 'dateOfJoining',
      header: 'Joined',
      accessor: (r) => r.dateOfJoining,
    }),
    dateColumn<EmployeeReportRow>({
      id: 'dateOfExit',
      header: 'Exited',
      accessor: (r) => r.dateOfExit,
    }),
  ],
  rowId: (r) => r.employeeCode,
  renderFilters: ({ state }) => (
    <>
      <DepartmentFilter
        value={state.filters.departmentId}
        onChange={(v) => {
          state.setFilter('departmentId', v);
        }}
      />
      <DesignationFilter
        value={state.filters.designationId}
        onChange={(v) => {
          state.setFilter('designationId', v);
        }}
      />
      <FilterSelect
        label="Status"
        allLabel="All statuses"
        value={state.filters.status}
        options={EMPLOYMENT_STATUS_OPTIONS}
        onChange={(v) => {
          state.setFilter('status', v);
        }}
      />
      <FilterSelect
        label="Employment type"
        allLabel="All types"
        value={state.filters.employmentType}
        options={EMPLOYMENT_TYPE_OPTIONS}
        onChange={(v) => {
          state.setFilter('employmentType', v);
        }}
      />
    </>
  ),
};

// ---------------------------------------------------------------------------------------

const ATTENDANCE_CONFIG = {
  defaultSort: [
    { field: 'date', direction: 'desc' },
    { field: 'fullName', direction: 'asc' },
  ],
  filters: {
    from: textFilter(),
    to: textFilter(),
    departmentId: textFilter(),
    employeeId: textFilter(),
    status: enumFilter(ATTENDANCE_FILTERS),
  },
} satisfies ListQueryConfig;

const timeCell = (timeZone: string) => (instant: string | null) =>
  instant ? formatTime(instant, { timeZone }) : null;

export const attendanceSpec: ReportSpec<'attendance', typeof ATTENDANCE_CONFIG.filters> = {
  type: 'attendance',
  config: ATTENDANCE_CONFIG,
  toFilters: (v, today) => ({
    from: validDate(v.from, monthRange(monthOf(today)).from),
    to: validDate(v.to, today),
    ...(v.departmentId ? { departmentId: v.departmentId as DepartmentId } : {}),
    ...(v.employeeId ? { employeeId: v.employeeId as EmployeeId } : {}),
    ...(v.status ? { status: v.status } : {}),
  }),
  columns: (timeZone) => {
    const time = timeCell(timeZone);
    return [
      calendarDateColumn<AttendanceReportRow>(),
      nameColumn<AttendanceReportRow>(),
      departmentColumn<AttendanceReportRow>(),
      badgeColumn<AttendanceReportRow, NonNullable<AttendanceReportRow['status']>>({
        id: 'status',
        header: 'Status',
        accessor: (r) => r.status,
        ...styleMap(ATTENDANCE_STATUS_STYLE),
        fallback: NOT_MARKED_STYLE.label,
      }),
      textColumn<AttendanceReportRow>({
        id: 'checkInAt',
        header: 'Check-in',
        accessor: (r) => time(r.checkInAt),
      }),
      textColumn<AttendanceReportRow>({
        id: 'checkOutAt',
        header: 'Check-out',
        accessor: (r) => time(r.checkOutAt),
      }),
      numberColumn<AttendanceReportRow>('workedMinutes', 'Worked', formatDuration),
      numberColumn<AttendanceReportRow>('lateMinutes', 'Late', (m) =>
        m > 0 ? formatDuration(m) : '—',
      ),
      textColumn<AttendanceReportRow>({
        id: 'missingCheckout',
        header: 'Missing check-out',
        accessor: (r) => (r.missingCheckout ? 'Yes' : null),
      }),
    ];
  },
  rowId: (r) => `${r.employeeCode}|${r.date}`,
  renderFilters: ({ state, filters }) => (
    <>
      {dateRangeControl(state, filters)}
      <DepartmentFilter
        value={state.filters.departmentId}
        onChange={(v) => {
          state.setFilter('departmentId', v);
        }}
      />
      <EmployeeFilter
        value={state.filters.employeeId}
        onChange={(v) => {
          state.setFilter('employeeId', v);
        }}
      />
      <FilterSelect
        label="Status"
        allLabel="All statuses"
        value={state.filters.status}
        options={ATTENDANCE_FILTER_OPTIONS}
        onChange={(v) => {
          state.setFilter('status', v);
        }}
      />
    </>
  ),
};

// ---------------------------------------------------------------------------------------

const MONTHLY_CONFIG = {
  defaultSort: [{ field: 'fullName', direction: 'asc' }],
  filters: { month: textFilter(), departmentId: textFilter(), employeeId: textFilter() },
} satisfies ListQueryConfig;

function monthOptions(today: IsoDate) {
  const current = monthOf(today);
  return Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(current, -i);
    return {
      value: month,
      label: formatDate(`${month}-01`, { style: 'long' }).replace(/\s\d{1,2},/, ''),
    };
  });
}

export const attendanceMonthlySpec: ReportSpec<
  'attendance-monthly',
  typeof MONTHLY_CONFIG.filters
> = {
  type: 'attendance-monthly',
  config: MONTHLY_CONFIG,
  toFilters: (v, today) => ({
    month: v.month !== undefined && isIsoMonth(v.month) ? v.month : monthOf(today),
    ...(v.departmentId ? { departmentId: v.departmentId as DepartmentId } : {}),
    ...(v.employeeId ? { employeeId: v.employeeId as EmployeeId } : {}),
  }),
  columns: () => [
    nameColumn<AttendanceMonthlyReportRow>(),
    departmentColumn<AttendanceMonthlyReportRow>(),
    numberColumn<AttendanceMonthlyReportRow>('workingDays', 'Working days'),
    numberColumn<AttendanceMonthlyReportRow>('present', 'Present'),
    numberColumn<AttendanceMonthlyReportRow>('late', 'Late'),
    numberColumn<AttendanceMonthlyReportRow>('halfDay', 'Half day'),
    numberColumn<AttendanceMonthlyReportRow>('absent', 'Absent'),
    numberColumn<AttendanceMonthlyReportRow>('onLeave', 'On leave'),
    numberColumn<AttendanceMonthlyReportRow>('totalWorkedMinutes', 'Worked', formatDuration),
    numberColumn<AttendanceMonthlyReportRow>('attendanceRate', 'Attendance', (r) =>
      formatPercent(r),
    ),
  ],
  rowId: (r) => `${r.employeeCode}|${r.month}`,
  renderFilters: ({ state, filters, today }) => (
    <>
      <RequiredSelect
        label="Month"
        value={filters.month}
        options={monthOptions(today)}
        onChange={(v) => {
          state.setFilter('month', v);
        }}
      />
      <DepartmentFilter
        value={state.filters.departmentId}
        onChange={(v) => {
          state.setFilter('departmentId', v);
        }}
      />
      <EmployeeFilter
        value={state.filters.employeeId}
        onChange={(v) => {
          state.setFilter('employeeId', v);
        }}
      />
    </>
  ),
};

// ---------------------------------------------------------------------------------------

const LEAVE_CONFIG = {
  defaultSort: [
    { field: 'fullName', direction: 'asc' },
    { field: 'leaveType', direction: 'asc' },
  ],
  filters: {
    year: textFilter(),
    departmentId: textFilter(),
    leaveTypeId: textFilter(),
    employeeId: textFilter(),
  },
} satisfies ListQueryConfig;

export const leaveUtilizationSpec: ReportSpec<'leave-utilization', typeof LEAVE_CONFIG.filters> = {
  type: 'leave-utilization',
  config: LEAVE_CONFIG,
  toFilters: (v, today) => ({
    year: v.year !== undefined && /^\d{4}$/.test(v.year) ? Number(v.year) : yearOf(today),
    ...(v.departmentId ? { departmentId: v.departmentId as DepartmentId } : {}),
    ...(v.leaveTypeId ? { leaveTypeId: v.leaveTypeId as LeaveTypeId } : {}),
    ...(v.employeeId ? { employeeId: v.employeeId as EmployeeId } : {}),
  }),
  columns: () => [
    nameColumn<LeaveUtilizationReportRow>(),
    departmentColumn<LeaveUtilizationReportRow>(),
    textColumn<LeaveUtilizationReportRow>({
      id: 'leaveType',
      header: 'Leave type',
      accessor: (r) => r.leaveType,
    }),
    numberColumn<LeaveUtilizationReportRow>('entitled', 'Entitled'),
    numberColumn<LeaveUtilizationReportRow>('carriedForward', 'Carried'),
    numberColumn<LeaveUtilizationReportRow>('adjusted', 'Adjusted'),
    numberColumn<LeaveUtilizationReportRow>('used', 'Used'),
    numberColumn<LeaveUtilizationReportRow>('pending', 'Pending'),
    numberColumn<LeaveUtilizationReportRow>('available', 'Available'),
    numberColumn<LeaveUtilizationReportRow>('utilization', 'Utilization', (r) => formatPercent(r)),
  ],
  rowId: (r) => `${r.employeeCode}|${r.leaveType}|${String(r.leaveYear)}`,
  renderFilters: ({ state, filters, today }) => {
    const year = yearOf(today);
    return (
      <>
        <RequiredSelect
          label="Leave year"
          value={String(filters.year)}
          options={[year + 1, year, year - 1, year - 2].map((y) => ({
            value: String(y),
            label: String(y),
          }))}
          onChange={(v) => {
            state.setFilter('year', v);
          }}
        />
        <DepartmentFilter
          value={state.filters.departmentId}
          onChange={(v) => {
            state.setFilter('departmentId', v);
          }}
        />
        <LeaveTypeFilter
          value={state.filters.leaveTypeId}
          onChange={(v) => {
            state.setFilter('leaveTypeId', v);
          }}
        />
        <EmployeeFilter
          value={state.filters.employeeId}
          onChange={(v) => {
            state.setFilter('employeeId', v);
          }}
        />
      </>
    );
  },
};

// ---------------------------------------------------------------------------------------

const DEPARTMENTS_CONFIG = {
  defaultSort: [{ field: 'name', direction: 'asc' }],
  filters: { date: textFilter() },
} satisfies ListQueryConfig;

export const departmentsSpec: ReportSpec<'departments', typeof DEPARTMENTS_CONFIG.filters> = {
  type: 'departments',
  config: DEPARTMENTS_CONFIG,
  toFilters: (v, today) => ({ date: validDate(v.date, today) }),
  columns: () => [
    textColumn<DepartmentReportRow>({
      id: 'name',
      header: 'Department',
      accessor: (r) => r.name,
      enableHiding: false,
      meta: { cellClassName: 'font-medium' },
    }),
    textColumn<DepartmentReportRow>({
      id: 'departmentCode',
      header: 'Code',
      accessor: (r) => r.departmentCode,
    }),
    textColumn<DepartmentReportRow>({ id: 'head', header: 'Head', accessor: (r) => r.head }),
    numberColumn<DepartmentReportRow>('headcount', 'Headcount'),
    numberColumn<DepartmentReportRow>('active', 'Active'),
    numberColumn<DepartmentReportRow>('onNotice', 'On notice'),
    numberColumn<DepartmentReportRow>('presentToday', 'Present'),
    numberColumn<DepartmentReportRow>('onLeaveToday', 'On leave'),
    numberColumn<DepartmentReportRow>('attendanceRate', 'Attendance (month)', (r) =>
      formatPercent(r),
    ),
  ],
  rowId: (r) => r.departmentCode,
  renderFilters: ({ state, filters }) => (
    <DateFilter
      label="Reference date"
      value={filters.date ?? ''}
      onChange={(v) => {
        state.setFilter('date', v);
      }}
    />
  ),
};

// ---------------------------------------------------------------------------------------

const AVAILABILITY_CONFIG = {
  defaultSort: [
    { field: 'date', direction: 'asc' },
    { field: 'fullName', direction: 'asc' },
  ],
  filters: { from: textFilter(), to: textFilter(), departmentId: textFilter() },
} satisfies ListQueryConfig;

/** Two weeks ahead by default: availability is for planning. */
const AVAILABILITY_DAYS = 14;

export const availabilitySpec: ReportSpec<'availability', typeof AVAILABILITY_CONFIG.filters> = {
  type: 'availability',
  config: AVAILABILITY_CONFIG,
  toFilters: (v, today) => ({
    from: validDate(v.from, today),
    to: validDate(v.to, addDays(today, AVAILABILITY_DAYS - 1)),
    ...(v.departmentId ? { departmentId: v.departmentId as DepartmentId } : {}),
  }),
  columns: () => [
    calendarDateColumn<AvailabilityReportRow>(),
    nameColumn<AvailabilityReportRow>(),
    departmentColumn<AvailabilityReportRow>(),
    badgeColumn<AvailabilityReportRow, AvailabilityReportRow['availability']>({
      id: 'availability',
      header: 'Availability',
      accessor: (r) => r.availability,
      ...styleMap(AVAILABILITY_STYLE),
    }),
    textColumn<AvailabilityReportRow>({
      id: 'leaveType',
      header: 'Leave type',
      accessor: (r) => r.leaveType,
    }),
  ],
  rowId: (r) => `${r.employeeCode}|${r.date}`,
  renderFilters: ({ state, filters }) => (
    <>
      {dateRangeControl(state, filters)}
      <DepartmentFilter
        value={state.filters.departmentId}
        onChange={(v) => {
          state.setFilter('departmentId', v);
        }}
      />
    </>
  ),
};
