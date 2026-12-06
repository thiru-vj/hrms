'use client';

import {
  useCurrentUser,
  useOrganizationAttendance,
  useTeamAttendance,
  useTodayAttendance,
} from '@hrms/app-core';
import type { AttendanceRowSortField } from '@hrms/data-access';
import { ATTENDANCE_FILTERS, asDepartmentId } from '@hrms/domain';
import type {
  AttendanceCounts,
  AttendanceFilter,
  AttendanceStatus,
  TeamAttendanceRow,
} from '@hrms/domain';
import { formatDuration, instantToZonedDate, isIsoDate } from '@hrms/shared-utils';
import { Button, DatePicker, cn } from '@hrms/ui-web';
import { SearchX } from 'lucide-react';
import { useMemo } from 'react';
import {
  DataTable,
  EmptyState,
  FilterBar,
  FilterCombobox,
  PageHeader,
  badgeColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, textFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import {
  ATTENDANCE_FILTER_LABEL,
  ATTENDANCE_STATUS_STYLE,
  statusStyle,
  timeIn,
} from '../lib/status';

const SORT_FIELDS: readonly AttendanceRowSortField[] = [
  'employeeName',
  'employeeCode',
  'department',
  'status',
  'checkInAt',
  'checkOutAt',
  'workedMinutes',
  'lateMinutes',
];

const BOARD_STATE = {
  defaultSort: [{ field: 'employeeName', direction: 'asc' }],
  sortFields: SORT_FIELDS,
  filters: {
    date: textFilter(),
    status: enumFilter(ATTENDANCE_FILTERS),
    departmentId: textFilter(),
  },
} satisfies ListQueryConfig<AttendanceRowSortField>;

/** Status chips in display order, with the count each one reads. */
const CHIPS: readonly { value: AttendanceFilter; count: keyof AttendanceCounts }[] = [
  { value: 'PRESENT', count: 'present' },
  { value: 'LATE', count: 'late' },
  { value: 'HALF_DAY', count: 'halfDay' },
  { value: 'ABSENT', count: 'absent' },
  { value: 'ON_LEAVE', count: 'onLeave' },
  { value: 'NOT_MARKED', count: 'notMarked' },
  { value: 'HOLIDAY', count: 'holiday' },
  { value: 'WEEKLY_OFF', count: 'weeklyOff' },
];

function buildColumns(timeZone: string, withDepartment: boolean) {
  const columns: DataTableColumnDef<TeamAttendanceRow>[] = [
    textColumn<TeamAttendanceRow>({
      id: 'employeeName',
      header: 'Employee',
      accessor: (r) => r.employee.fullName,
      enableHiding: false,
      meta: { cellClassName: 'font-medium' },
    }),
    textColumn<TeamAttendanceRow>({
      id: 'employeeCode',
      header: 'Code',
      accessor: (r) => r.employee.employeeCode,
    }),
    ...(withDepartment
      ? [
          textColumn<TeamAttendanceRow>({
            id: 'department',
            header: 'Department',
            accessor: (r) => r.department?.name,
          }),
        ]
      : []),
    badgeColumn<TeamAttendanceRow, AttendanceStatus | 'NOT_MARKED'>({
      id: 'status',
      header: 'Status',
      accessor: (r) => r.status ?? 'NOT_MARKED',
      tone: (v) => (v === 'NOT_MARKED' ? 'muted' : ATTENDANCE_STATUS_STYLE[v].tone),
      label: (v) => statusStyle(v === 'NOT_MARKED' ? null : v).label,
      icon: (v) => statusStyle(v === 'NOT_MARKED' ? null : v).icon,
    }),
    textColumn<TeamAttendanceRow>({
      id: 'checkInAt',
      header: 'Check-in',
      accessor: (r) => (r.checkInAt ? timeIn(r.checkInAt, timeZone) : null),
      meta: { cellClassName: 'tabular-nums' },
    }),
    textColumn<TeamAttendanceRow>({
      id: 'checkOutAt',
      header: 'Check-out',
      accessor: (r) =>
        r.checkOutAt ? timeIn(r.checkOutAt, timeZone) : r.missingCheckout ? 'Missing' : null,
      meta: { cellClassName: 'tabular-nums' },
    }),
    textColumn<TeamAttendanceRow>({
      id: 'workedMinutes',
      header: 'Worked',
      accessor: (r) => (r.workedMinutes > 0 ? formatDuration(r.workedMinutes) : null),
      meta: { align: 'right', cellClassName: 'tabular-nums' },
    }),
    textColumn<TeamAttendanceRow>({
      id: 'lateMinutes',
      header: 'Late by',
      accessor: (r) => (r.lateMinutes > 0 ? formatDuration(r.lateMinutes) : null),
      meta: { align: 'right', cellClassName: 'tabular-nums' },
    }),
  ];
  return columns;
}

function isoToDate(value: string): Date | undefined {
  if (!isIsoDate(value)) return undefined;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function dateToIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

interface StatusChipsProps {
  counts: AttendanceCounts | undefined;
  value: AttendanceFilter | undefined;
  onChange: (value: AttendanceFilter | undefined) => void;
}

/** "All / Present / Late …" toggle chips with counts. Hidden buckets with no one in them. */
function StatusChips({ counts, value, onChange }: StatusChipsProps) {
  return (
    <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant={value === undefined ? 'primary' : 'outline'}
        aria-pressed={value === undefined}
        onClick={() => {
          onChange(undefined);
        }}
      >
        All{counts ? ` · ${String(counts.total)}` : ''}
      </Button>
      {CHIPS.filter(
        (chip) =>
          chip.value === value ||
          !counts ||
          counts[chip.count] > 0 ||
          !['HOLIDAY', 'WEEKLY_OFF', 'HALF_DAY'].includes(chip.value),
      ).map((chip) => (
        <Button
          key={chip.value}
          size="sm"
          variant={value === chip.value ? 'primary' : 'outline'}
          aria-pressed={value === chip.value}
          onClick={() => {
            onChange(value === chip.value ? undefined : chip.value);
          }}
        >
          {ATTENDANCE_FILTER_LABEL[chip.value]}
          {counts ? ` · ${String(counts[chip.count])}` : ''}
        </Button>
      ))}
    </div>
  );
}

export interface AttendanceBoardPageProps {
  scope: 'team' | 'org';
}

/**
 * `/attendance/team` (manager: direct reports) and `/attendance/organization` (admin:
 * everyone, with a department filter). Date, status chip, search, sort and page live in
 * the URL; counts come from the service for the whole (searched) population.
 */
export function AttendanceBoardPage({ scope }: AttendanceBoardPageProps) {
  const user = useCurrentUser();
  const timeZone = user?.timeZone ?? 'UTC';
  const today = useTodayAttendance();
  const state = useListQueryState(BOARD_STATE);
  const { query, filters, setFilter, setFilters, setQuery, reset, activeFilterCount } = state;
  const defaultDate = today.data?.date ?? instantToZonedDate(new Date(), timeZone);
  const date = filters.date && isIsoDate(filters.date) ? filters.date : defaultDate;
  const isOrg = scope === 'org';
  // Wait for the server's "today" (demo clock, employee zone) unless the URL names a date.
  const ready = Boolean(filters.date) || today.data !== undefined || today.error !== null;

  const params = {
    ...query,
    date,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };
  const teamQuery = useTeamAttendance(params, { enabled: ready && !isOrg });
  const orgQuery = useOrganizationAttendance(
    {
      ...params,
      ...(filters.departmentId ? { departmentId: asDepartmentId(filters.departmentId) } : {}),
    },
    { enabled: ready && isOrg },
  );
  const board = isOrg ? orgQuery : teamQuery;
  // Department options: every department on the unfiltered org board (≤ 100 people in v1).
  // TODO(B15): use the departments list once that service is merged.
  const allOrg = useOrganizationAttendance({ date, size: 100 }, { enabled: ready && isOrg });
  const departmentOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of allOrg.data?.items ?? []) {
      if (row.department) seen.set(row.department.id, row.department.name);
    }
    return [...seen]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [allOrg.data]);

  const columns = useMemo(() => buildColumns(timeZone, isOrg), [timeZone, isOrg]);
  const title = isOrg ? 'Organization attendance' : 'Team attendance';
  // The date counts as a filter only when it differs from today.
  const filterCount = activeFilterCount - (filters.date && filters.date === defaultDate ? 1 : 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={
          isOrg
            ? 'Everyone’s attendance on one day, by department and status.'
            : 'Your direct reports’ attendance on one day.'
        }
      />
      <FilterBar
        search={{
          value: filters.q,
          onChange: (q) => {
            setFilter('q', q);
          },
          placeholder: 'Search by name or code',
        }}
        activeCount={filterCount}
        onClear={reset}
      >
        <DatePicker
          aria-label="Date"
          value={isoToDate(date)}
          onValueChange={(next) => {
            setFilter(
              'date',
              next && dateToIso(next) !== defaultDate ? dateToIso(next) : undefined,
            );
          }}
          className="w-full sm:w-44"
        />
        {isOrg ? (
          <FilterCombobox
            label="Department"
            value={filters.departmentId}
            options={departmentOptions}
            onChange={(value) => {
              setFilters({ departmentId: value });
            }}
          />
        ) : null}
      </FilterBar>
      <StatusChips
        counts={board.data?.counts}
        value={filters.status}
        onChange={(value) => {
          setFilter('status', value);
        }}
      />
      <DataTable<TeamAttendanceRow, AttendanceRowSortField>
        label={`${title} on ${date}`}
        data={board.data}
        columns={columns}
        query={query}
        onQueryChange={setQuery}
        getRowId={(r) => r.employee.id}
        isLoading={board.isPending}
        isFetching={board.isFetching && !board.isPending}
        error={board.error}
        onRetry={() => void board.refetch()}
        empty={
          <EmptyState
            icon={SearchX}
            size="sm"
            titleAs="p"
            title={
              board.data?.counts.total === 0
                ? isOrg
                  ? 'No employees on this day'
                  : 'You have no direct reports on this day'
                : 'No one matches these filters'
            }
          />
        }
        className={cn(board.isFetching && 'transition-opacity')}
      />
    </div>
  );
}
