'use client';

import {
  useCan,
  useCurrentUser,
  useEmployeeAttendanceHistory,
  useEmployeeLeaveRequests,
  useEmployeeMonthSummary,
} from '@hrms/app-core';
import type { LeaveRequestSortField, ListQuery } from '@hrms/data-access';
import type { Employee, LeaveRequest, Permission } from '@hrms/domain';
import { addMonths, instantToZonedDate, monthOf, monthRange } from '@hrms/shared-utils';
import { Button, Card, CardContent, CardHeader, CardTitle, IconButton } from '@hrms/ui-web';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useState } from 'react';
import { AttendanceCalendar, MonthSummaryStats } from '@/features/attendance';
import {
  LEAVE_STATUS_ICON,
  LEAVE_STATUS_LABEL,
  LEAVE_STATUS_TONE,
  LeaveBalanceCards,
  formatLeaveDays,
  formatLeaveRange,
} from '@/features/leave';
import {
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  badgeColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';

interface ReadPermissions {
  self: Permission;
  team: Permission;
  any: Permission;
}

/**
 * May the signed-in user read this employee's records? Self with the self permission, a
 * direct report with the team permission (managers, read-only), anyone with the any one.
 */
export function useCanReadEmployee(employee: Employee, perms: ReadPermissions): boolean {
  const can = useCan();
  const user = useCurrentUser();
  const me = user?.employee?.id ?? null;
  if (can(perms.any)) return true;
  if (me !== null && employee.id === me) return can(perms.self);
  return me !== null && employee.manager?.id === me && can(perms.team);
}

function monthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function NoAccess({ icon, title }: { icon: typeof Clock; title: string }) {
  return (
    <EmptyState
      bordered
      icon={icon}
      title={title}
      description="You can only see this for yourself and your direct reports."
    />
  );
}

/** Month stats + read-only calendar of one employee (manager: team; admin: anyone). */
export function EmployeeAttendanceTab({ employee }: { employee: Employee }) {
  const visible = useCanReadEmployee(employee, {
    self: 'attendance:self',
    team: 'attendance:read:team',
    any: 'attendance:read:any',
  });
  const today = instantToZonedDate(new Date(), employee.effectiveTimeZone);
  const current = monthOf(today);
  const [month, setMonth] = useState(current);
  const summary = useEmployeeMonthSummary(employee.id, month, { enabled: visible });
  const history = useEmployeeAttendanceHistory(employee.id, monthRange(month), {
    enabled: visible,
  });
  if (!visible) return <NoAccess icon={Clock} title="Attendance is private" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1">
        <IconButton
          aria-label="Previous month"
          variant="ghost"
          onClick={() => {
            setMonth(addMonths(month, -1));
          }}
        >
          <ChevronLeft aria-hidden />
        </IconButton>
        <h2
          className="text-foreground min-w-40 text-center text-base font-semibold"
          aria-live="polite"
        >
          {monthTitle(month)}
        </h2>
        <IconButton
          aria-label="Next month"
          variant="ghost"
          disabled={month >= current}
          onClick={() => {
            setMonth(addMonths(month, 1));
          }}
        >
          <ChevronRight aria-hidden />
        </IconButton>
        {month !== current ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMonth(current);
            }}
          >
            This month
          </Button>
        ) : null}
      </div>
      {summary.error && !summary.data ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <MonthSummaryStats summary={summary.data} isLoading={summary.isPending} />
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Calendar</CardTitle>
        </CardHeader>
        <CardContent>
          {history.data ? (
            <AttendanceCalendar
              days={history.data}
              today={today}
              label={`${employee.fullName}'s attendance for ${monthTitle(month)}`}
            />
          ) : history.error ? (
            <ErrorState error={history.error} onRetry={() => void history.refetch()} />
          ) : (
            <LoadingState label="Loading the calendar" lines={6} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

const REQUEST_COLUMNS: DataTableColumnDef<LeaveRequest>[] = [
  textColumn({ id: 'leaveType', header: 'Type', accessor: (r) => r.leaveType.name }),
  textColumn({ id: 'startDate', header: 'Dates', accessor: (r) => formatLeaveRange(r) }),
  textColumn({ id: 'totalDays', header: 'Days', accessor: (r) => formatLeaveDays(r.totalDays) }),
  badgeColumn({
    id: 'status',
    header: 'Status',
    accessor: (r) => r.status,
    tone: LEAVE_STATUS_TONE,
    label: LEAVE_STATUS_LABEL,
    icon: LEAVE_STATUS_ICON,
  }),
];

/** Balances + requests of one employee (manager: team; admin: anyone). Read-only. */
export function EmployeeLeaveTab({ employee }: { employee: Employee }) {
  const visible = useCanReadEmployee(employee, {
    self: 'leave:read:self',
    team: 'leave:read:team',
    any: 'leave:read:any',
  });
  const [query, setQuery] = useState<
    Required<Pick<ListQuery<LeaveRequestSortField>, 'page' | 'size' | 'sort'>>
  >({ page: 0, size: 10, sort: [{ field: 'startDate', direction: 'desc' }] });
  const requests = useEmployeeLeaveRequests(visible ? employee.id : null, query);
  if (!visible) return <NoAccess icon={CalendarDays} title="Leave is private" />;

  return (
    <div className="space-y-6">
      <LeaveBalanceCards employeeId={employee.id} />
      <section aria-labelledby="employee-leave-requests" className="space-y-2">
        <h2 id="employee-leave-requests" className="text-foreground text-lg font-semibold">
          Requests
        </h2>
        <DataTable<LeaveRequest, LeaveRequestSortField>
          label={`Leave requests of ${employee.fullName}`}
          data={requests.data}
          columns={REQUEST_COLUMNS}
          query={query}
          onQueryChange={setQuery}
          getRowId={(r) => r.id}
          isLoading={requests.isPending}
          isFetching={requests.isFetching}
          error={requests.error}
          onRetry={() => void requests.refetch()}
          enableColumnVisibility={false}
          empty={
            <EmptyState
              size="sm"
              titleAs="p"
              icon={CalendarDays}
              title="No leave requests"
              description={`${employee.firstName} has not applied for leave yet.`}
            />
          }
        />
      </section>
    </div>
  );
}
