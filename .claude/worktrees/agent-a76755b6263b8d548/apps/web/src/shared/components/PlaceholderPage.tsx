import type { ReactNode } from 'react';
import { ComingSoon } from './ComingSoon';
import type { ComingSoonProps } from './ComingSoon';
import { PageHeader } from './PageHeader';

export interface PlaceholderPageProps {
  title: string;
  description?: string;
  batch: ComingSoonProps['batch'];
  children?: ReactNode;
}

/** Heading + "Coming in BNN" body used by every not-yet-built workspace route. */
export function PlaceholderPage({ title, description, batch, children }: PlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} {...(description ? { description } : {})} />
      <ComingSoon batch={batch}>{children}</ComingSoon>
    </div>
  );
}
