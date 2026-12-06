import { Badge, Separator } from '@hrms/ui-web';
import type { ReactNode } from 'react';
import type { ComingSoonProps } from './ComingSoon';

export interface AuthPlaceholderProps {
  title: string;
  description?: string;
  batch: ComingSoonProps['batch'];
  children?: ReactNode;
}

/** Placeholder content for the auth card until the auth feature lands. */
export function AuthPlaceholder({ title, description, batch, children }: AuthPlaceholderProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      <Separator />
      <div className="flex justify-center">
        <Badge tone="primary">Coming in {batch}</Badge>
      </div>
      {children}
    </div>
  );
}
