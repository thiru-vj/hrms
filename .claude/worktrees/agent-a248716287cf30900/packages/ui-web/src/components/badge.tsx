import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';
import { focusRing } from '../lib/styles';

/**
 * Soft background + strong text (doc 09 §4): every pair is ≥ 4.5:1 in light and dark,
 * verified by @hrms/ui-tokens' contrast test. `muted` stays off `--elevated`, where
 * muted text fails in light mode.
 */
export const badgeVariants = cva(
  [
    'inline-flex w-fit shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors',
    '[&>svg]:pointer-events-none [&>svg]:size-3',
    focusRing,
  ],
  {
    variants: {
      tone: {
        neutral: 'border-transparent bg-elevated text-foreground',
        primary: 'border-transparent bg-primary-soft text-primary',
        success: 'border-transparent bg-secondary-soft text-secondary-strong',
        warning: 'border-transparent bg-tertiary-soft text-tertiary-strong',
        danger: 'border-transparent bg-destructive-soft text-destructive-strong',
        muted: 'border-border bg-transparent text-muted-foreground',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

export interface BadgeProps extends ComponentProps<'span'>, VariantProps<typeof badgeVariants> {
  asChild?: boolean;
}

export function Badge({ className, tone, asChild = false, ...props }: BadgeProps) {
  const Comp = asChild ? Slot.Root : 'span';
  return (
    <Comp
      data-slot="badge"
      data-tone={tone ?? 'neutral'}
      className={cn(badgeVariants({ tone }), className)}
      {...props}
    />
  );
}
