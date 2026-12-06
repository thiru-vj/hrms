import { cn } from '@hrms/ui-web';
import { CircleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';

export interface AuthNoticeProps {
  tone?: 'info' | 'error';
  title: string;
  children?: ReactNode;
  /** Buttons / links under the text. */
  action?: ReactNode;
  className?: string;
}

/** Inline message on the auth card (not configured, not supported in this mode, errors). */
export function AuthNotice({ tone = 'info', title, children, action, className }: AuthNoticeProps) {
  const Icon = tone === 'error' ? CircleAlert : Info;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex gap-3 rounded-lg border p-3 text-sm',
        tone === 'error'
          ? 'border-destructive bg-destructive-soft text-destructive-strong'
          : 'border-border bg-elevated text-foreground',
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium">{title}</p>
        {children ? <div className="text-muted-foreground">{children}</div> : null}
        {action ? <div className="mt-2 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
