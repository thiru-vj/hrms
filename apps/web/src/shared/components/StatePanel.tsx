import { cn } from '@hrms/ui-web';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type StateTone = 'muted' | 'primary' | 'danger';
export type StateSize = 'sm' | 'md' | 'lg';

const TONE_CLASSES: Record<StateTone, string> = {
  muted: 'bg-elevated text-muted-foreground',
  primary: 'bg-primary-soft text-primary',
  danger: 'bg-destructive-soft text-destructive-strong',
};

const ICON_SIZES: Record<StateSize, { bubble: string; icon: string }> = {
  sm: { bubble: 'size-10', icon: 'size-5' },
  md: { bubble: 'size-12', icon: 'size-6' },
  lg: { bubble: 'size-16', icon: 'size-8' },
};

/** Round icon "bubble" used by EmptyState, ErrorState and StatusScreen. Decorative. */
export function StateIcon({
  icon: Icon,
  tone = 'muted',
  size = 'md',
}: {
  icon: LucideIcon;
  tone?: StateTone;
  size?: StateSize;
}) {
  const sizes = ICON_SIZES[size];
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        sizes.bubble,
        TONE_CLASSES[tone],
      )}
    >
      <Icon aria-hidden className={sizes.icon} />
    </span>
  );
}

export interface StatePanelProps {
  icon: LucideIcon;
  tone?: StateTone;
  size?: StateSize;
  /** Rendered above the title (e.g. a status-code badge). */
  eyebrow?: ReactNode;
  title: ReactNode;
  /** Heading level of the title. Default `h2`; full-page screens use `h1`. */
  titleAs?: 'h1' | 'h2' | 'h3' | 'p';
  description?: ReactNode;
  action?: ReactNode;
  /** Extra content under the actions (e.g. a correlation id). */
  footer?: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}

const TITLE_SIZES: Record<StateSize, string> = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-2xl tracking-tight',
};

/** Centered icon + title + description + actions. The shared layout for page states. */
export function StatePanel({
  icon,
  tone = 'muted',
  size = 'md',
  eyebrow,
  title,
  titleAs: Title = 'h2',
  description,
  action,
  footer,
  className,
  role,
}: StatePanelProps) {
  return (
    <div
      role={role}
      className={cn(
        'flex flex-col items-center justify-center text-center',
        size === 'sm' ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10',
        className,
      )}
    >
      <StateIcon icon={icon} tone={tone} size={size} />
      {eyebrow}
      <Title className={cn('text-foreground font-semibold', TITLE_SIZES[size])}>{title}</Title>
      {description ? (
        <div className="text-muted-foreground max-w-md text-sm">{description}</div>
      ) : null}
      {action ? (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div>
      ) : null}
      {footer}
    </div>
  );
}
