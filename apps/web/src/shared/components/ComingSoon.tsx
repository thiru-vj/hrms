import { Construction } from 'lucide-react';
import type { ReactNode } from 'react';

export interface ComingSoonProps {
  /** Implementation batch from docs/implementation, e.g. "B13". */
  batch: `B${number}`;
  children?: ReactNode;
}

/** Placeholder body for routes whose feature has not been built yet. */
export function ComingSoon({ batch, children }: ComingSoonProps) {
  return (
    <section
      aria-label="Coming soon"
      className="border-border bg-surface text-muted-foreground flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center"
    >
      <Construction aria-hidden className="size-8" />
      <p className="text-foreground font-medium">Coming in {batch}</p>
      {children ? <div className="max-w-prose text-sm">{children}</div> : null}
    </section>
  );
}
