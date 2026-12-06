import { StatusBadge } from '@hrms/ui-web';
import { FlaskConical, PlugZap } from 'lucide-react';
import type { DataMode } from '@/config/env';

const MODE_BADGES = {
  demo: { tone: 'warning', label: 'Demo', icon: FlaskConical, title: 'Demo mode: sample data' },
  live: {
    tone: 'success',
    label: 'Live',
    icon: PlugZap,
    title: 'Live mode: connected to the server',
  },
} as const;

export interface ModeBadgeProps {
  /** Active data mode. TODO(B09): the shell passes the session's mode. */
  mode: DataMode;
  className?: string;
}

/** Small pill showing the active data mode (presentational). */
export function ModeBadge({ mode, className }: ModeBadgeProps) {
  const { tone, label, icon, title } = MODE_BADGES[mode];
  return (
    <StatusBadge
      tone={tone}
      label={label}
      icon={icon}
      title={title}
      data-mode={mode}
      {...(className !== undefined && { className })}
    />
  );
}
