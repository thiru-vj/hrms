import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
} from '@hrms/ui-web';
import type { LucideIcon } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components';

export interface ListCardProps<T> {
  title: string;
  description?: ReactNode;
  /** "View all" target. */
  href?: Route;
  hrefLabel?: string;
  items: readonly T[] | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  emptyTitle: string;
  emptyIcon: LucideIcon;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  className?: string;
}

/** A dashboard card holding a short list, with loading, error and empty states. */
export function ListCard<T>({
  title,
  description,
  href,
  hrefLabel = 'View all',
  items,
  isLoading,
  error,
  onRetry,
  emptyTitle,
  emptyIcon,
  getKey,
  renderItem,
  className,
}: ListCardProps<T>) {
  let body: ReactNode;
  if (items === undefined && isLoading) {
    body = <LoadingState label={`Loading ${title}`} lines={3} />;
  } else if (items === undefined) {
    body = <ErrorState error={error} size="sm" titleAs="p" onRetry={onRetry} />;
  } else if (items.length === 0) {
    body = <EmptyState icon={emptyIcon} size="sm" titleAs="p" title={emptyTitle} />;
  } else {
    body = (
      <ul className="divide-border divide-y">
        {items.map((item) => (
          <li key={getKey(item)} className="py-2.5 first:pt-0 last:pb-0">
            {renderItem(item)}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <Card className={cn('gap-4', className)}>
      <CardHeader>
        <CardTitle>
          <h3>{title}</h3>
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {href ? (
          <CardAction>
            <Button asChild variant="ghost" size="sm">
              <Link href={href}>
                {hrefLabel}
                <span className="sr-only">: {title}</span>
              </Link>
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
