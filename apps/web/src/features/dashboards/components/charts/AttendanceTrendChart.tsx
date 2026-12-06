'use client';

import type { AttendanceTrendPoint } from '@hrms/domain';
import { formatDate } from '@hrms/shared-utils';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TooltipContentProps } from 'recharts';
import { ChartCard } from '@/shared/components';
import { formatDayLabel } from '../../lib/dashboard-format';
import { ChartDataTable } from './ChartDataTable';
import {
  AXIS_TICK,
  ChartLegend,
  ChartTooltipFrame,
  GRID_STROKE,
  type ChartSeries,
} from './chart-parts';

type SeriesKey = 'present' | 'onLeave' | 'absent';

/** Fixed categorical order (chart-1, chart-2, chart-3): color follows the series, never rank. */
const SERIES: readonly ChartSeries<SeriesKey>[] = [
  { key: 'present', label: 'Present', color: 'var(--chart-1)' },
  { key: 'onLeave', label: 'On leave', color: 'var(--chart-2)' },
  { key: 'absent', label: 'Absent', color: 'var(--chart-3)' },
];

function TrendTooltip({ active, payload }: TooltipContentProps) {
  const point = payload[0]?.payload as AttendanceTrendPoint | undefined;
  if (!active || !point) return null;
  return (
    <ChartTooltipFrame
      title={formatDate(point.date, { style: 'medium' })}
      rows={[
        ...SERIES.map((s) => ({ label: s.label, value: point[s.key], color: s.color })),
        { label: 'Late (of present)', value: point.late },
      ]}
    />
  );
}

export interface AttendanceTrendChartProps {
  title: string;
  description: string;
  points: readonly AttendanceTrendPoint[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

/** Present / on leave / absent per working day: three thin lines on one axis. */
export function AttendanceTrendChart({
  title,
  description,
  points,
  isLoading,
  error,
  onRetry,
}: AttendanceTrendChartProps) {
  const data = points ?? [];
  const average = (key: SeriesKey) =>
    data.length > 0 ? Math.round(data.reduce((sum, p) => sum + p[key], 0) / data.length) : 0;
  const summary =
    data.length > 0
      ? `${title}: over ${String(data.length)} working days, on average ${String(average('present'))} present, ${String(average('onLeave'))} on leave and ${String(average('absent'))} absent per day.`
      : title;
  return (
    <ChartCard
      title={title}
      description={description}
      isLoading={isLoading}
      error={points === undefined ? error : undefined}
      onRetry={onRetry}
      isEmpty={!isLoading && points !== undefined && data.length === 0}
      bodyClassName="h-72"
      footer={
        data.length > 0 ? (
          <ChartDataTable
            caption={title}
            columns={['Date', 'Present', 'Late', 'On leave', 'Absent']}
            rows={data.map((p) => [
              formatDate(p.date, { style: 'medium' }),
              p.present,
              p.late,
              p.onLeave,
              p.absent,
            ])}
          />
        ) : undefined
      }
    >
      <div className="flex h-full flex-col gap-2">
        <ChartLegend series={SERIES} />
        <div role="figure" aria-label={summary} className="min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              <XAxis
                dataKey="date"
                tickFormatter={formatDayLabel}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: GRID_STROKE }}
                minTickGap={16}
              />
              <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
              <Tooltip
                content={TrendTooltip}
                cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              />
              {SERIES.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, stroke: 'var(--surface)', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </ChartCard>
  );
}
