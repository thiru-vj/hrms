import { Badge, Card, CardContent } from '@hrms/ui-web';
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
    <Card aria-label="Coming soon" role="region" className="border-dashed py-14 shadow-none">
      <CardContent className="flex flex-col items-center gap-3 text-center">
        <span className="bg-primary-soft text-primary flex size-12 items-center justify-center rounded-full">
          <Construction aria-hidden className="size-6" />
        </span>
        <p className="text-foreground font-medium">Coming in {batch}</p>
        <Badge tone="muted">Placeholder</Badge>
        {children ? (
          <div className="text-muted-foreground max-w-prose text-sm">{children}</div>
        ) : null}
      </CardContent>
    </Card>
  );
}
