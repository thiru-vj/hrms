import { Badge } from '@hrms/ui-web';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatePanel, type StateTone } from './StatePanel';

export interface StatusScreenProps {
  icon: LucideIcon;
  /** Short status code shown above the title, e.g. "404". */
  code?: string;
  title: string;
  description: ReactNode;
  /** Usually ui-web Buttons (`<Button asChild><Link …/></Button>` for navigation). */
  action?: ReactNode;
  /** Icon tint. Default `muted`; error routes use `danger`. */
  tone?: StateTone;
  /** Extra content under the actions (e.g. a `CorrelationId`). */
  footer?: ReactNode;
}

/**
 * Full-height status message for 403 / 404 / error routes: the page-level variant of
 * `EmptyState` / `ErrorState` (same `StatePanel` layout, `h1` title).
 */
export function StatusScreen({
  icon,
  code,
  title,
  description,
  action,
  tone = 'muted',
  footer,
}: StatusScreenProps) {
  return (
    <section className="flex min-h-[60dvh] flex-col items-center justify-center">
      <StatePanel
        icon={icon}
        tone={tone}
        size="lg"
        titleAs="h1"
        eyebrow={
          code ? (
            <Badge tone="muted" className="font-mono tracking-widest">
              {code}
            </Badge>
          ) : null
        }
        title={title}
        description={description}
        action={action}
        footer={footer}
        className="gap-4 py-16"
      />
    </section>
  );
}
