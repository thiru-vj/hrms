import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export interface StatusScreenProps {
  icon: LucideIcon;
  /** Short status code shown above the title, e.g. "404". */
  code?: string;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}

/**
 * Full-height status message for 403 / 404 / error routes.
 * TEMP styling. TODO(post-merge, B11): align with ErrorState / EmptyState from @hrms/ui-web.
 */
export function StatusScreen({ icon: Icon, code, title, description, action }: StatusScreenProps) {
  return (
    <section className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <Icon aria-hidden className="text-muted-foreground size-10" />
      {code ? (
        <p className="text-muted-foreground font-mono text-sm tracking-widest">{code}</p>
      ) : null}
      <h1 className="text-foreground text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="text-muted-foreground max-w-md text-sm">{description}</div>
      {action ? <div className="mt-2 flex items-center gap-3">{action}</div> : null}
    </section>
  );
}
