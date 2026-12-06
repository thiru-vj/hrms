'use client';

import type { AppError, ReportSummary } from '@hrms/data-access';
import { formatNumber } from '@hrms/shared-utils';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from '@/shared/components';

/** Height of one bar row (bar + gap), px. */
const ROW_HEIGHT = 32;
const AXIS_HEIGHT = 8;
/** Long category labels (department names) are clipped to this. */
const MAX_LABEL_CHARS = 22;

const UNIT_LABEL: Record<ReportSummary['unit'], [one: string, many: string]> = {
  employees: ['employee', 'employees'],
  days: ['day', 'days'],
};

function unitText(value: number, unit: ReportSummary['unit']): string {
  const [one, many] = UNIT_LABEL[unit];
  return `${formatNumber(value)} ${value === 1 ? one : many}`;
}

function clip(label: string): string {
  return label.length > MAX_LABEL_CHARS ? `${label.slice(0, MAX_LABEL_CHARS - 1)}…` : label;
}

interface Datum {
  key: string;
  label: string;
  value: number;
}

function ChartTooltip({
  active,
  payload,
  unit,
}: {
  active?: boolean | undefined;
  payload?: readonly { payload?: unknown }[] | undefined;
  unit: ReportSummary['unit'];
}) {
  const datum = payload?.[0]?.payload as Datum | undefined;
  if (!active || !datum) return null;
  return (
    <div className="border-border bg-surface text-foreground rounded-md border px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{datum.label}</p>
      <p className="text-muted-foreground tabular-nums">{unitText(datum.value, unit)}</p>
    </div>
  );
}

export interface ReportSummaryChartProps {
  summary: ReportSummary | undefined;
  isLoading: boolean;
  error: AppError | null;
  onRetry: () => void;
}

/**
 * Single-series horizontal bar chart of a report's totals (every filtered row, not the
 * visible page). One hue (`--chart-1`), value labels at the bar ends, a hover tooltip and a
 * visually hidden list so the figures never depend on the picture.
 */
export function ReportSummaryChart({
  summary,
  isLoading,
  error,
  onRetry,
}: ReportSummaryChartProps) {
  const data: Datum[] = summary?.buckets ?? [];
  const isEmpty = data.length === 0 || data.every((d) => d.value === 0);
  const height = Math.max(3, data.length) * ROW_HEIGHT + AXIS_HEIGHT;
  return (
    <ChartCard
      title={summary?.title ?? 'Summary'}
      description={
        summary ? `Across all ${formatNumber(summary.totalRows)} matching rows` : undefined
      }
      isLoading={isLoading && !summary}
      error={summary ? undefined : (error ?? undefined)}
      onRetry={onRetry}
      isEmpty={isEmpty}
      bodyClassName="h-auto"
    >
      {summary ? (
        <>
          <ul className="sr-only">
            {data.map((d) => (
              <li key={d.key}>
                {d.label}: {unitText(d.value, summary.unit)}
              </li>
            ))}
          </ul>
          <div aria-hidden style={{ height }}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 480, height }}
            >
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 0, right: 48, bottom: 0, left: 0 }}
                barCategoryGap={8}
              >
                <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis type="number" hide allowDecimals={false} domain={[0, 'dataMax']} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={clip}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: 'var(--elevated)' }}
                  content={(props) => (
                    <ChartTooltip
                      active={props.active}
                      payload={props.payload}
                      unit={summary.unit}
                    />
                  )}
                />
                <Bar
                  dataKey="value"
                  fill="var(--chart-1)"
                  radius={[0, 4, 4, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="value"
                    position="right"
                    formatter={(v: unknown) => (typeof v === 'number' ? formatNumber(v) : '')}
                    style={{ fill: 'var(--foreground)', fontSize: 12 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : null}
    </ChartCard>
  );
}
