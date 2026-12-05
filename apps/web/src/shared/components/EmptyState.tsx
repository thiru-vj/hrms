import { cn } from '@hrms/ui-web';
import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatePanel, type StateSize } from './StatePanel';

export interface EmptyStateProps {
  /** Default: an inbox. */
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  /** Usually a ui-web Button ("Add employee", "Clear filters"). */
  action?: ReactNode;
  /** `sm` inside tables and cards, `md` (default) for page bodies. */
  size?: Exclude<StateSize, 'lg'>;
  /** Draw a dashed border around it (page bodies). Default false. */
  bordered?: boolean;
  /** Heading level of the title. Default `h2`; use `p` inside tables. */
  titleAs?: 'h2' | 'h3' | 'p';
  className?: string;
}

/** "Nothing here yet" / "No results" message with an optional call to action. */
export function EmptyState({
  icon = Inbox,
  title,
  description,
  action,
  size = 'md',
  bordered = false,
  titleAs = 'h2',
  className,
}: EmptyStateProps) {
  return (
    <StatePanel
      icon={icon}
      size={size}
      title={title}
      titleAs={titleAs}
      description={description}
      action={action}
      className={cn(bordered && 'border-border rounded-lg border border-dashed', className)}
    />
  );
}
