'use client';

import type { MonthAttendanceSummary } from '@hrms/domain';
import { formatDuration, formatPercent } from '@hrms/shared-utils';
import { CalendarCheck, CircleX, Clock3, Timer } from 'lucide-react';
import { StatCard } from '@/shared/components';

export interface MonthSummaryStatsProps {
  summary: MonthAttendanceSummary | undefined;
  isLoading: boolean;
}

/** Four KPI tiles for one employee's month (up to today). */
export function MonthSummaryStats({ summary, isLoading }: MonthSummaryStatsProps) {
  const s = summary;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Attendance rate"
        icon={CalendarCheck}
        isLoading={isLoading}
        value={s ? formatPercent(s.attendanceRate) : '—'}
        hint={
          s
            ? `${String(s.present + s.halfDay)} of ${String(s.workingDays)} working days so far`
            : undefined
        }
      />
      <StatCard
        label="Late arrivals"
        icon={Clock3}
        isLoading={isLoading}
        value={s?.late ?? '—'}
        hint={s ? `${String(s.earlyDepartures)} early departures` : undefined}
      />
      <StatCard
        label="Absent"
        icon={CircleX}
        isLoading={isLoading}
        value={s?.absent ?? '—'}
        hint={
          s
            ? `${String(s.onLeave)} on leave · ${String(s.missingCheckouts)} missing check-outs`
            : undefined
        }
      />
      <StatCard
        label="Average worked"
        icon={Timer}
        isLoading={isLoading}
        value={s ? formatDuration(s.averageWorkedMinutes) : '—'}
        hint={s ? `${formatDuration(s.totalWorkedMinutes)} in total` : undefined}
      />
    </div>
  );
}
