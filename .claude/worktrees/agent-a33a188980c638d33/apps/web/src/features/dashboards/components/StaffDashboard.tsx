'use client';

import { useStaffDashboard } from '@hrms/app-core';
import type { Holiday, LeaveRequest } from '@hrms/domain';
import { formatDate } from '@hrms/shared-utils';
import { Badge } from '@hrms/ui-web';
import { CalendarOff, PartyPopper } from 'lucide-react';
import { CheckInCard, MonthSummaryStats } from '@/features/attendance';
import {
  LeaveBalanceCards,
  LeaveStatusBadge,
  formatLeaveDays,
  formatLeaveRange,
} from '@/features/leave';
import { routes } from '@/lib/routes';
import { ListCard } from './ListCard';

function RequestItem({ request }: { request: LeaveRequest }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-foreground truncate text-sm font-medium">{request.leaveType.name}</p>
        <p className="text-muted-foreground text-xs">
          {formatLeaveRange(request)} · {formatLeaveDays(request.totalDays)}
        </p>
      </div>
      <LeaveStatusBadge status={request.status} />
    </div>
  );
}

function HolidayItem({ holiday }: { holiday: Holiday }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-foreground truncate text-sm font-medium">{holiday.name}</p>
      <p className="text-muted-foreground shrink-0 text-xs tabular-nums">
        {formatDate(holiday.date, { style: 'medium' })}
      </p>
    </div>
  );
}

/**
 * My day (doc 08 §3, staff column): today's check-in, this month's attendance, leave
 * balances, recent and pending requests, upcoming holidays.
 */
export function StaffDashboard() {
  const query = useStaffDashboard();
  const data = query.data;
  const retry = () => void query.refetch();
  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <CheckInCard />
        <section aria-labelledby="month-summary-heading" className="space-y-3">
          <h2 id="month-summary-heading" className="text-foreground text-lg font-semibold">
            This month
          </h2>
          <MonthSummaryStats summary={data?.monthSummary} isLoading={query.isPending} />
        </section>
      </div>
      <LeaveBalanceCards />
      <div className="grid gap-4 lg:grid-cols-2">
        <ListCard
          title="Recent leave requests"
          description={
            data ? (
              <span className="inline-flex items-center gap-2">
                Your latest requests
                {data.pendingRequestCount > 0 ? (
                  <Badge tone="warning">{data.pendingRequestCount} pending</Badge>
                ) : null}
              </span>
            ) : (
              'Your latest requests'
            )
          }
          href={routes.leave.mine}
          items={data?.recentRequests}
          isLoading={query.isPending}
          error={query.error}
          onRetry={retry}
          emptyIcon={CalendarOff}
          emptyTitle="You have not requested any leave yet"
          getKey={(r) => r.id}
          renderItem={(r) => <RequestItem request={r} />}
        />
        <ListCard
          title="Upcoming holidays"
          description="The next 90 days"
          href={routes.holidays}
          items={data?.upcomingHolidays}
          isLoading={query.isPending}
          error={query.error}
          onRetry={retry}
          emptyIcon={PartyPopper}
          emptyTitle="No holidays in the next 90 days"
          getKey={(h) => h.id}
          renderItem={(h) => <HolidayItem holiday={h} />}
        />
      </div>
    </div>
  );
}
