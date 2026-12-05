'use client';

import type { AppErrorKind } from '@hrms/data-access';
import { Button, IconButton, cn, toast } from '@hrms/ui-web';
import {
  Check,
  CircleAlert,
  Copy,
  FileQuestion,
  Lock,
  RefreshCw,
  ShieldAlert,
  Timer,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { getErrorCopy } from '../errors/errorCopy';
import { StatePanel, type StateSize } from './StatePanel';

const KIND_ICONS: Readonly<Record<AppErrorKind, LucideIcon>> = {
  validation: CircleAlert,
  unauthenticated: Lock,
  forbidden: ShieldAlert,
  not_found: FileQuestion,
  conflict: RefreshCw,
  rate_limited: Timer,
  network: WifiOff,
  server: CircleAlert,
};

/** Correlation id with a copy button, for support requests. */
export function CorrelationId({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setCopied(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      toast.error('Could not copy the reference. Select it and copy it manually.');
    }
  }

  return (
    <div
      className={cn(
        'text-muted-foreground flex items-center justify-center gap-1 text-xs',
        className,
      )}
    >
      <span>Reference:</span>
      <code className="bg-elevated text-foreground rounded px-1.5 py-0.5 font-mono select-all">
        {value}
      </code>
      <IconButton
        size="sm"
        aria-label={copied ? 'Reference copied' : 'Copy reference'}
        onClick={() => void copy()}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </IconButton>
    </div>
  );
}

export interface ErrorStateProps {
  /** Anything thrown or returned by a query; normalized with `toAppError`. */
  error: unknown;
  /** Shows a "Try again" button. */
  onRetry?: () => void;
  /** Override the kind-based title / description. */
  title?: ReactNode;
  description?: ReactNode;
  /** Extra actions next to "Try again". */
  action?: ReactNode;
  /** `sm` inside tables and cards. Default `md`. */
  size?: Exclude<StateSize, 'lg'>;
  titleAs?: 'h2' | 'h3' | 'p';
  className?: string;
}

/**
 * Friendly error message for a failed query or action: copy per `AppError.kind`, an
 * optional retry, and the server's `correlationId` (copyable) when there is one.
 */
export function ErrorState({
  error,
  onRetry,
  title,
  description,
  action,
  size = 'md',
  titleAs = 'h2',
  className,
}: ErrorStateProps) {
  const copy = getErrorCopy(error);
  const { appError } = copy;
  const retry = onRetry ? (
    <Button variant="outline" size={size === 'sm' ? 'sm' : 'md'} onClick={onRetry}>
      <RefreshCw aria-hidden />
      Try again
    </Button>
  ) : null;

  return (
    <StatePanel
      role="alert"
      icon={KIND_ICONS[appError.kind]}
      tone="danger"
      size={size}
      title={title ?? copy.title}
      titleAs={titleAs}
      description={description ?? copy.description}
      action={
        retry || action ? (
          <>
            {retry}
            {action}
          </>
        ) : null
      }
      footer={appError.correlationId ? <CorrelationId value={appError.correlationId} /> : null}
      {...(className ? { className } : {})}
    />
  );
}
