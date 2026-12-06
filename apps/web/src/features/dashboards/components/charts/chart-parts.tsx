/**
 * Shared chart chrome: token-based axis and grid styles, an HTML legend and a tooltip frame.
 * Text always uses text tokens; the series color only marks the swatch.
 */

export interface ChartSeries<K extends string = string> {
  key: K;
  label: string;
  /** A `--chart-*` token, e.g. `var(--chart-1)`. */
  color: string;
}

export const GRID_STROKE = 'var(--border)';
export const AXIS_TICK = { fill: 'var(--muted-foreground)', fontSize: 12 } as const;

/** Legend row above the plot (always shown for two or more series). */
export function ChartLegend({ series }: { series: readonly ChartSeries[] }) {
  return (
    <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export interface TooltipRow {
  label: string;
  value: number | string;
  color?: string;
}

/** Tooltip panel on the surface token, with tabular values. */
export function ChartTooltipFrame({ title, rows }: { title: string; rows: readonly TooltipRow[] }) {
  return (
    <div className="bg-surface border-border text-foreground min-w-40 rounded-md border p-2.5 text-xs shadow-md">
      <p className="mb-1.5 font-medium">{title}</p>
      <dl className="space-y-1">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground flex items-center gap-1.5">
              {row.color ? (
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: row.color }}
                />
              ) : (
                <span aria-hidden className="size-2" />
              )}
              {row.label}
            </dt>
            <dd className="tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
