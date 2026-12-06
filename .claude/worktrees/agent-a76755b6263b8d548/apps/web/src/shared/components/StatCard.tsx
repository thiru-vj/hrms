import { Badge, Card, Skeleton, cn, type BadgeTone } from '@hrms/ui-web';
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export type StatTrend = 'up' | 'down' | 'flat';
/** Whether the change is good, bad or neither (independent of its direction). */
export type StatDeltaTone = 'positive' | 'negative' | 'neutral';

export interface StatDelta {
  /** Display text, e.g. "+12%" or "3 fewer". Format with shared-utils. */
  value: string;
  trend: StatTrend;
  /** Default: `up` → positive, `down` → negative, `flat` → neutral. */
  tone?: StatDeltaTone;
  /** Context after the badge, e.g. "vs last month". */
  label?: string;
}

export interface StatCardProps {
  label: string;
  value: ReactNode;
  /** Small text under the value. */
  hint?: ReactNode;
  delta?: StatDelta;
  icon?: LucideIcon;
  isLoading?: boolean;
  /** Makes the whole card a link (e.g. to the filtered list). */
  href?: Route;
  className?: string;
}

const TREND_ICONS: Record<StatTrend, LucideIcon> = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
};
const TONE_BADGE: Record<StatDeltaTone, BadgeTone> = {
  positive: 'success',
  negative: 'danger',
  neutral: 'muted',
};
const DEFAULT_TONE: Record<StatTrend, StatDeltaTone> = {
  up: 'positive',
  down: 'negative',
  flat: 'neutral',
};
const TREND_TEXT: Record<StatTrend, string> = { up: 'Up', down: 'Down', flat: 'No change' };

function DeltaBadge({ delta }: { delta: StatDelta }) {
  const Icon = TREND_ICONS[delta.trend];
  const tone = delta.tone ?? DEFAULT_TONE[delta.trend];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <Badge tone={TONE_BADGE[tone]}>
        <Icon aria-hidden />
        <span className="sr-only">{TREND_TEXT[delta.trend]}</span>
        {delta.value}
      </Badge>
      {delta.label ? <span className="text-muted-foreground">{delta.label}</span> : null}
    </div>
  );
}

/** KPI tile: label, big value, optional trend badge, icon and link. */
export function StatCard({
  label,
  value,
  hint,
  delta,
  icon: Icon,
  isLoading = false,
  href,
  className,
}: StatCardProps) {
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-2">
        <p className="text-muted-foreground text-sm font-medium">{label}</p>
        {isLoading ? (
          <>
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 w-32" />
            <span className="sr-only">Loading {label}</span>
          </>
        ) : (
          <>
            <p className="text-foreground text-3xl font-semibold tracking-tight tabular-nums">
              {value}
            </p>
            {delta ? <DeltaBadge delta={delta} /> : null}
            {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
          </>
        )}
      </div>
      {Icon ? (
        <span className="bg-primary-soft text-primary flex size-10 shrink-0 items-center justify-center rounded-md">
          <Icon aria-hidden className="size-5" />
        </span>
      ) : null}
    </div>
  );

  return (
    <Card
      aria-busy={isLoading || undefined}
      className={cn(
        'relative gap-0 p-5',
        href && 'hover:border-primary focus-within:ring-ring transition-colors focus-within:ring-2',
        className,
      )}
    >
      {href ? (
        <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  );
}
