import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
  cn,
} from '@hrms/ui-web';
import { ChartNoAxesColumn } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';

export interface ChartCardProps {
  title: string;
  description?: ReactNode;
  /** Header actions (range select, export button…). */
  actions?: ReactNode;
  isLoading?: boolean;
  /** Show the empty state instead of the chart. */
  isEmpty?: boolean;
  /** When set (and not loading), shows ErrorState. */
  error?: unknown;
  onRetry?: () => void;
  /** Replaces the default empty state. */
  empty?: ReactNode;
  /** Height of the chart body (and of every state). Default `h-64`. */
  bodyClassName?: string;
  footer?: ReactNode;
  className?: string;
  /** The chart, e.g. a Recharts `<ResponsiveContainer>`. */
  children?: ReactNode;
}

/** Card frame for a chart, with loading / empty / error states at a fixed height. */
export function ChartCard({
  title,
  description,
  actions,
  isLoading = false,
  isEmpty = false,
  error,
  onRetry,
  empty,
  bodyClassName = 'h-64',
  footer,
  className,
  children,
}: ChartCardProps) {
  let body: ReactNode;
  if (isLoading) {
    body = (
      <div className="flex h-full flex-col justify-end gap-2" aria-hidden>
        <Skeleton className="h-full w-full" />
      </div>
    );
  } else if (error !== undefined && error !== null) {
    body = (
      <ErrorState
        error={error}
        size="sm"
        titleAs="p"
        className="h-full"
        {...(onRetry ? { onRetry } : {})}
      />
    );
  } else if (isEmpty) {
    body = empty ?? (
      <EmptyState
        icon={ChartNoAxesColumn}
        size="sm"
        titleAs="p"
        title="No data yet"
        description="There is nothing to show for this period."
        className="h-full"
      />
    );
  } else {
    body = children;
  }

  return (
    <Card className={cn('gap-4', className)} aria-busy={isLoading || undefined}>
      <CardHeader>
        <CardTitle>
          <h3>{title}</h3>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {actions ? <CardAction>{actions}</CardAction> : null}
      </CardHeader>
      <CardContent>
        <div className={cn('w-full', bodyClassName)}>
          {isLoading ? <span className="sr-only">Loading {title}</span> : null}
          {body}
        </div>
      </CardContent>
      {footer ? (
        <div className="text-muted-foreground border-border border-t px-6 pt-4 text-sm">
          {footer}
        </div>
      ) : null}
    </Card>
  );
}
