'use client';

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
import type { TooltipContentProps } from 'recharts';
import { ChartCard } from '@/shared/components';
import { ChartDataTable } from './ChartDataTable';
import { AXIS_TICK, ChartTooltipFrame, GRID_STROKE } from './chart-parts';

export interface BarListDatum {
  key: string;
  label: string;
  value: number;
  /** Extra tooltip / table detail, e.g. "3 requests". */
  detail?: string;
}

export interface BarListChartProps {
  title: string;
  description: string;
  /** Names the measure in the tooltip and table, e.g. "Employees". */
  valueLabel: string;
  formatValue?: (value: number) => string;
  data: readonly BarListDatum[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  /** `--chart-*` token for the single series. Default `var(--chart-1)`. */
  color?: string;
}

const ROW_HEIGHT = 36;

function renderTooltip(
  { active, payload }: TooltipContentProps,
  valueLabel: string,
  formatValue: (value: number) => string,
  color: string,
) {
  const datum = payload[0]?.payload as BarListDatum | undefined;
  if (!active || !datum) return null;
  return (
    <ChartTooltipFrame
      title={datum.label}
      rows={[
        { label: valueLabel, value: formatValue(datum.value), color },
        ...(datum.detail ? [{ label: 'Detail', value: datum.detail }] : []),
      ]}
    />
  );
}

/**
 * One series of magnitudes by category: horizontal bars (long labels stay readable),
 * sorted by the caller, with the value as a direct label at the bar end.
 */
export function BarListChart({
  title,
  description,
  valueLabel,
  formatValue = String,
  data,
  isLoading,
  error,
  onRetry,
  color = 'var(--chart-1)',
}: BarListChartProps) {
  const rows = data ?? [];
  const height = Math.max(160, rows.length * ROW_HEIGHT + 24);
  const summary = `${title}: ${rows.map((d) => `${d.label} ${formatValue(d.value)}`).join(', ')}.`;

  return (
    <ChartCard
      title={title}
      description={description}
      isLoading={isLoading}
      error={data === undefined ? error : undefined}
      onRetry={onRetry}
      isEmpty={!isLoading && data !== undefined && rows.every((d) => d.value === 0)}
      bodyClassName={isLoading || rows.length === 0 ? 'h-64' : 'h-auto'}
      footer={
        rows.length > 0 ? (
          <ChartDataTable
            caption={title}
            columns={['Name', valueLabel, ...(rows.some((d) => d.detail) ? ['Detail'] : [])]}
            rows={rows.map((d) => [
              d.label,
              formatValue(d.value),
              ...(rows.some((r) => r.detail) ? [d.detail ?? ''] : []),
            ])}
          />
        ) : undefined
      }
    >
      <div role="figure" aria-label={summary} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
            barCategoryGap={8}
          >
            <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="label"
              width={128}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              content={(props) => renderTooltip(props, valueLabel, formatValue, color)}
              cursor={{ fill: 'var(--elevated)' }}
            />
            <Bar
              dataKey="value"
              name={valueLabel}
              fill={color}
              radius={[0, 4, 4, 0]}
              maxBarSize={20}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="value"
                position="right"
                formatter={(value: unknown) => formatValue(Number(value))}
                style={{ fill: 'var(--foreground)', fontSize: 12 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
