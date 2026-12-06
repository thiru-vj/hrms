import { cva, type VariantProps } from 'class-variance-authority';
import { Progress as ProgressPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

const indicatorVariants = cva('h-full w-full flex-1 transition-transform', {
  variants: {
    tone: {
      primary: 'bg-primary',
      success: 'bg-secondary',
      warning: 'bg-tertiary',
      danger: 'bg-destructive',
    },
  },
  defaultVariants: { tone: 'primary' },
});

export interface ProgressProps
  extends ComponentProps<typeof ProgressPrimitive.Root>, VariantProps<typeof indicatorVariants> {}

export function Progress({ className, value, max = 100, tone, ...props }: ProgressProps) {
  const percent = value == null ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      max={max}
      className={cn('bg-elevated relative h-2 w-full overflow-hidden rounded-full', className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={indicatorVariants({ tone })}
        style={{ transform: `translateX(-${String(100 - percent)}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}
