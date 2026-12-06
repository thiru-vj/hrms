import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

/** Loading placeholder. Decorative: pair it with an accessible busy state on the region. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('bg-elevated animate-pulse rounded-md', className)}
      {...props}
    />
  );
}
