import { cn } from '@hrms/ui-web';
import { FlaskConical } from 'lucide-react';
import type { DataMode } from '@/config/env';

export interface DemoModeBannerProps {
  /** Active data mode; the banner renders only in `demo`. TODO(B09): from the session. */
  mode: DataMode;
  className?: string;
}

/**
 * Persistent "Demo mode" notice (doc 11 §5.4): shown above the topbar whenever the app runs
 * on the in-browser mock backend. Not dismissible, so nobody mistakes demo data for real data.
 */
export function DemoModeBanner({ mode, className }: DemoModeBannerProps) {
  if (mode !== 'demo') return null;

  return (
    <div
      role="region"
      aria-label="Demo mode"
      className={cn(
        'border-tertiary bg-tertiary-soft text-tertiary-strong flex items-center justify-center gap-2 border-b px-4 py-1.5 text-center text-sm',
        className,
      )}
    >
      <FlaskConical aria-hidden className="size-4 shrink-0" />
      <p>
        <span className="font-semibold">Demo mode.</span> Sample data that stays in this browser;
        nothing is sent to a server.
      </p>
    </div>
  );
}
