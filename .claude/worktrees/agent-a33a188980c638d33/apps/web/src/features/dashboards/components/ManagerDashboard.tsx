'use client';

import { useManagerDashboard } from '@hrms/app-core';
import type { LeaveCalendarEntry, LeaveRequest } from '@hrms/domain';
import { formatDate } from '@hrms/shared-utils';
import {
  CalendarOff,
  CircleX,
  ClipboardPen,
  Clock3,
  Inbox,
  ListChecks,
  Palmtree,
  UserCheck,
} from 'lucide-react';
import type { Route } from 'next';
import { LeaveStatusBadge, formatLeaveDays, formatLeaveRange } from '@/features/leave';
import { routes } from '@/lib/routes';
import { StatCard } from '@/shared/components';
import { ListCard } from './ListCard';
import { AttendanceTrendChart } from './charts/AttendanceTrendChart';

const teamBoard = (status: string): Route => `${routes.attendance.team}?status=${status}` as Route;

function LeaveEntryItem({ entry }: { entry: LeaveCalendarEntry | LeaveRequest }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-foreground truncate text-sm font-medium">{entry.employee.fullName}</p>
        <p className="text-muted-foreground text-xs">
          {entry.leaveType.name} · {formatLeaveRange(entry)} · {formatLeaveDays(entry.totalDays)}
        </p>
      </div>
      <LeaveStatusBadge status={entry.status} />
    </div>
  );
}

/**
 * My team (doc 08 §3, manager column): who is in today, the approval and correction queues,
 * who is off this week and a two-week attendance trend.
 */
export function ManagerDashboard() {
  const query = useManagerDashboard();
  const data = query.data;
  const kpis = data?.kpis;
  const loading = query.isPending;
  const retry = () => void query.refetch();
  const value = (n: number | undefined) => n ?? '—';
  const of = kpis ? `of ${String(kpis.teamSize)} on the team today` : undefined;
  return (
    <div className="space-y-6">
      <section aria-label="Team today" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Present"
          icon={UserCheck}
          isLoading={loading}
          value={value(kpis?.present)}
          hint={of}
          href={teamBoard('PRESENT')}
        />
        <StatCard
          label="Late"
          icon={Clock3}
          isLoading={loading}
          value={value(kpis?.late)}
          hint="Checked in after the grace period"
          href={teamBoard('LATE')}
        />
        <StatCard
          label="Absent"
          icon={CircleX}
          isLoading={loading}
          value={value(kpis?.absent)}
          hint={data ? `${String(data.teamToday.notMarked)} not checked in yet` : undefined}
          href={teamBoard('ABSENT')}
        />
        <StatCard
          label="On leave"
          icon={Palmtree}
          isLoading={loading}
          value={value(kpis?.onLeave)}
          hint="Full-day approved leave"
          href={teamBoard('ON_LEAVE')}
        />
        <StatCard
          label="Pending approvals"
          icon={ListChecks}
          isLoading={loading}
          value={value(kpis?.pendingApprovals)}
          hint="Leave requests waiting for you"
          href={routes.approvals}
        />
        <StatCard
          label="Pending corrections"
          icon={ClipboardPen}
          isLoading={loading}
          value={value(kpis?.pendingCorrections)}
          hint="Attendance corrections to review"
          href={`${routes.attendance.corrections}?view=review` as Route}
        />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard
          title="Who's off this week"
          description={
            data
              ? `${formatDate(data.week.from, { style: 'medium' })} – ${formatDate(data.week.to, { style: 'medium' })}`
              : undefined
          }
          href={`${routes.leave.calendar}?scope=team` as Route}
          hrefLabel="Open calendar"
          items={data?.offThisWeek}
          isLoading={loading}
          error={query.error}
          onRetry={retry}
          emptyIcon={CalendarOff}
          emptyTitle="Nobody on the team is off this week"
          getKey={(e) => e.requestId}
          renderItem={(e) => <LeaveEntryItem entry={e} />}
        />
        <ListCard
          title="Approval queue"
          description={
            kpis
              ? `Oldest first · ${String(kpis.pendingApprovals)} waiting`
              : 'Leave requests waiting for you'
          }
          href={routes.approvals}
          hrefLabel="Review"
          items={data?.approvalQueue}
          isLoading={loading}
          error={query.error}
          onRetry={retry}
          emptyIcon={Inbox}
          emptyTitle="Nothing waiting for your approval"
          getKey={(r) => r.id}
          renderItem={(r) => <LeaveEntryItem entry={r} />}
        />
      </div>
      <AttendanceTrendChart
        title="Team attendance, last two weeks"
        description="Direct reports per working day (weekends and holidays skipped)"
        points={data?.attendanceTrend}
        isLoading={loading}
        error={query.error}
        onRetry={retry}
      />
    </div>
  );
}
