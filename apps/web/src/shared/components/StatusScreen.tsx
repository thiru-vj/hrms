import { Badge } from '@hrms/ui-web';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface StatusScreenProps {
  icon: LucideIcon;
  /** Short status code shown above the title, e.g. "404". */
  code?: string;
  title: string;
  description: ReactNode;
  /** Usually ui-web Buttons (`<Button asChild><Link …/></Button>` for navigation). */
  action?: ReactNode;
}

/**
 * Full-height status message for 403 / 404 / error routes.
 * TODO(B11): share the layout with ErrorState / EmptyState once they exist.
 */
export function StatusScreen({ icon: Icon, code, title, description, action }: StatusScreenProps) {
  return (
    <section className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <span className="bg-elevated text-muted-foreground flex size-16 items-center justify-center rounded-full">
        <Icon aria-hidden className="size-8" />
      </span>
      {code ? (
        <Badge tone="muted" className="font-mono tracking-widest">
          {code}
        </Badge>
      ) : null}
      <h1 className="text-foreground text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="text-muted-foreground max-w-md text-sm">{description}</div>
      {action ? <div className="mt-2 flex flex-wrap items-center gap-3">{action}</div> : null}
    </section>
  );
}
