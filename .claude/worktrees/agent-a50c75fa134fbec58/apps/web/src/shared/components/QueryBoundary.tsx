'use client';

import { Skeleton } from '@hrms/ui-web';
import type { ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';

/** The parts of a TanStack Query result (or anything similar) QueryBoundary needs. */
export interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  refetch?: () => unknown;
}

export interface QueryBoundaryProps<T> {
  query: QueryLike<T>;
  /** Rendered with the data once it has loaded and is not empty. */
  children: (data: T) => ReactNode;
  /** Default: three skeleton lines. */
  loading?: ReactNode;
  /** Decide whether loaded data counts as empty (e.g. `(page) => page.items.length === 0`). */
  isEmpty?: (data: T) => boolean;
  /** Default: a generic EmptyState. */
  empty?: ReactNode;
  /** Replace the default ErrorState. */
  errorFallback?: (error: unknown, retry: () => void) => ReactNode;
}

/** Default loading placeholder: an accessible busy region with skeleton lines. */
export function LoadingState({ label = 'Loading', lines = 3 }: { label?: string; lines?: number }) {
  return (
    <div role="status" aria-busy="true" className="space-y-3 py-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={index === 0 ? 'h-6 w-1/3' : 'h-4 w-full'} />
      ))}
    </div>
  );
}

/**
 * Loading → error → empty → data for one query, so pages don't repeat the branching.
 * Data wins over a background refetch error (stale data stays visible); without data,
 * an error shows ErrorState with a retry that calls `query.refetch()`.
 *
 * @example
 * <QueryBoundary query={useEmployee(id)}>{(employee) => <EmployeeOverview employee={employee} />}</QueryBoundary>
 */
export function QueryBoundary<T>({
  query,
  children,
  loading,
  isEmpty,
  empty,
  errorFallback,
}: QueryBoundaryProps<T>) {
  const { data, error, refetch } = query;
  const retry = () => {
    void refetch?.();
  };

  if (data === undefined) {
    if (error !== null && error !== undefined) {
      return errorFallback ? (
        errorFallback(error, retry)
      ) : (
        <ErrorState error={error} {...(refetch ? { onRetry: retry } : {})} />
      );
    }
    return loading ?? <LoadingState />;
  }

  if (isEmpty?.(data)) {
    return empty ?? <EmptyState title="Nothing here yet" bordered />;
  }

  return children(data);
}
