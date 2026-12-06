'use client';

import { useAdminDashboard, usePermission } from '@hrms/app-core';
import type { AbsenceReason, AbsenteeRow, AuditLog } from '@hrms/domain';
import { formatDateTime, formatPercent } from '@hrms/shared-utils';
import { StatusBadge, type BadgeTone } from '@hrms/ui-web';
import {
  CalendarOff,
  CircleX,
  ListChecks,
  Palmtree,
  ScrollText,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Route } from 'next';
import { actionLabel, entityTypeLabel } from '@/features/audit';
import { formatLeaveDays } from '@/features/leave';
import { useViewerTimeZone } from '@/features/notifications';
import { routes } from '@/lib/routes';
import { StatCard } from '@/shared/components';
import { ListCard } from './ListCard';
import { AttendanceTrendChart } from './charts/AttendanceTrendChart';
import { BarListChart } from './charts/BarListChart';

const ABSENTEE_PREVIEW = 8;

const orgBoard = (status: string): Route =>
  `${routes.attendance.organization}?status=${status}` as Route;

const REASON: Record<AbsenceReason, { label: string; tone: BadgeTone }> = {
  ABSENT: { label: 'Absent', tone: 'danger' },
  ON_LEAVE: { label: 'On leave', tone: 'primary' },
  NOT_CHECKED_IN: { label: 'Not checked in', tone: 'muted' },
};

function AbsenteeItem({ row }: { row: AbsenteeRow }) {
  const reason = REASON[row.reason];
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-foreground truncate text-sm font-medium">{row.employee.fullName}</p>
        <p className="text-muted-foreground text-xs">
          {row.departmentName ?? 'No department'}
          {row.leaveTypeName ? ` · ${row.leaveTypeName}` : ''}
        </p>
      </div>
      <StatusBadge tone={reason.tone} label={reason.label} />
    </div>
  );
}

function ActivityItem({ log, timeZone }: { log: AuditLog; timeZone: string }) {
  return (
    <div className="min-w-0">
      <p className="text-foreground truncate text-sm font-medium">
        {actionLabel(log.action)}
        <span className="text-muted-foreground font-normal">
          {' '}
          · {log.entityLabel ?? entityTypeLabel(log.entityType)}
        </span>
      </p>
      <p className="text-muted-foreground text-xs">
        {log.actor?.name ?? 'System'} · {formatDateTime(log.occurredAt, { timeZone })}
      </p>
    </div>
  );
}

/**
 * Organization (doc 08 §3, admin column): headcount and movement, attendance today and over
 * 30 days, the admin approval step, leave by type, department headcount and recent activity.
 */
export function AdminDashboard() {
  const query = useAdminDashboard();
  const canAudit = usePermission('audit:read');
  const timeZone = useViewerTimeZone();
  const data = query.data;
  const kpis = data?.kpis;
  const loading = query.isPending;
  const retry = () => void query.refetch();
  const value = (n: number | undefined) => n ?? '—';
  const notCheckedIn = data?.todayCounts.notMarked;
  return (
    <div className="space-y-6">
      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Headcount"
          icon={Users}
          isLoading={loading}
          value={value(kpis?.totalEmployees)}
          hint={
            kpis
              ? `${String(kpis.activeEmployees)} active · ${String(kpis.onNoticeEmployees)} on notice · ${String(kpis.inactiveEmployees)} inactive`
              : undefined
          }
          href={routes.employees.list}
        />
        <StatCard
          label="Joiners this month"
          icon={UserPlus}
          isLoading={loading}
          value={value(kpis?.joinersThisMonth)}
          hint={kpis ? `${String(kpis.leaversThisMonth)} leaving this month` : undefined}
          href={routes.employees.list}
        />
        <StatCard
          label="Pending approvals"
          icon={ListChecks}
          isLoading={loading}
          value={value(kpis?.pendingAdminApprovals)}
          hint={
            kpis ? `At the admin step · ${String(kpis.pendingLeave)} pending in total` : undefined
          }
          href={routes.approvals}
        />
        <StatCard
          label="Present today"
          icon={UserCheck}
          isLoading={loading}
          value={value(kpis?.presentToday)}
          hint={
            data
              ? `${String(data.todayCounts.late)} late · of ${String(data.todayCounts.total)} on the books`
              : undefined
          }
          href={orgBoard('PRESENT')}
        />
        <StatCard
          label="Absent today"
          icon={CircleX}
          isLoading={loading}
          value={value(kpis?.absentToday)}
          hint={
            notCheckedIn !== undefined ? `${String(notCheckedIn)} not checked in yet` : undefined
          }
          href={orgBoard('ABSENT')}
        />
        <StatCard
          label="On leave today"
          icon={Palmtree}
          isLoading={loading}
          value={value(kpis?.onLeaveToday)}
          hint="Full-day approved leave"
          href={orgBoard('ON_LEAVE')}
        />
      </section>
      <AttendanceTrendChart
        title="Attendance, last 30 days"
        description="Everyone on the books per working day (weekends and holidays skipped)"
        points={data?.attendanceTrend}
        isLoading={loading}
        error={query.error}
        onRetry={retry}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <BarListChart
          title="Leave by type this year"
          description="Approved days in the current leave year"
          valueLabel="Days"
          formatValue={formatLeaveDays}
          data={data?.leaveByType.map((t) => {
            const used = data.leaveUtilization.find((u) => u.leaveTypeId === t.leaveTypeId);
            return {
              key: t.leaveTypeId,
              label: t.name,
              value: t.days,
              detail: `${String(t.requests)} requests${used ? ` · ${formatPercent(used.utilization)} of entitlement used` : ''}`,
            };
          })}
          isLoading={loading}
          error={query.error}
          onRetry={retry}
        />
        <BarListChart
          title="Department headcount"
          description="Active and on-notice employees"
          valueLabel="Employees"
          data={data?.departmentHeadcount.map((d) => ({
            key: d.department.id,
            label: d.department.name,
            value: d.headcount,
          }))}
          isLoading={loading}
          error={query.error}
          onRetry={retry}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard
          title="Not in today"
          description={
            data && data.absenteesToday.length > ABSENTEE_PREVIEW
              ? `Showing ${String(ABSENTEE_PREVIEW)} of ${String(data.absenteesToday.length)}`
              : 'Absent, on leave or not checked in yet'
          }
          href={routes.attendance.organization}
          hrefLabel="Open board"
          items={data?.absenteesToday.slice(0, ABSENTEE_PREVIEW)}
          isLoading={loading}
          error={query.error}
          onRetry={retry}
          emptyIcon={CalendarOff}
          emptyTitle="Everyone is in today"
          getKey={(r) => r.employee.id}
          renderItem={(r) => <AbsenteeItem row={r} />}
        />
        {canAudit ? (
          <ListCard
            title="Recent activity"
            description="The latest audit entries"
            href={routes.auditLogs}
            items={data?.recentActivity}
            isLoading={loading}
            error={query.error}
            onRetry={retry}
            emptyIcon={ScrollText}
            emptyTitle="No activity yet"
            getKey={(a) => a.id}
            renderItem={(a) => <ActivityItem log={a} timeZone={timeZone} />}
          />
        ) : null}
      </div>
    </div>
  );
}
