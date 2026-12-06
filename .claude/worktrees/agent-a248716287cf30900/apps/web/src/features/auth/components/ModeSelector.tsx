'use client';

import type { DataMode } from '@hrms/app-core';
import { cn } from '@hrms/ui-web';
import { FlaskConical, PlugZap } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { useRef } from 'react';

const MODE_OPTIONS: Record<DataMode, { label: string; hint: string; icon: typeof FlaskConical }> = {
  demo: {
    label: 'Demo',
    hint: 'Explore with sample data. Nothing leaves your browser.',
    icon: FlaskConical,
  },
  live: {
    label: 'Live',
    hint: "Sign in to your organization's workspace.",
    icon: PlugZap,
  },
};

export interface ModeSelectorProps {
  /** Enabled modes, in display order. Only these are shown. */
  modes: readonly DataMode[];
  value: DataMode;
  onChange: (mode: DataMode) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Segmented `Demo | Live` control (a radio group: arrow keys move the selection). The
 * selected mode's hint is shown under it.
 */
export function ModeSelector({ modes, value, onChange, disabled, className }: ModeSelectorProps) {
  const refs = useRef<Partial<Record<DataMode, HTMLButtonElement | null>>>({});

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0 || disabled) return;
    event.preventDefault();
    const index = modes.indexOf(value);
    const next = modes[(index + step + modes.length) % modes.length];
    if (next === undefined) return;
    onChange(next);
    refs.current[next]?.focus();
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div
        role="radiogroup"
        aria-label="Data mode"
        onKeyDown={onKeyDown}
        className="bg-elevated grid auto-cols-fr grid-flow-col gap-1 rounded-lg p-1"
      >
        {modes.map((mode) => {
          const { label, icon: Icon } = MODE_OPTIONS[mode];
          const selected = mode === value;
          return (
            <button
              key={mode}
              ref={(element) => {
                refs.current[mode] = element;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              onClick={() => {
                onChange(mode);
              }}
              className={cn(
                'focus-visible:ring-ring inline-flex h-9 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60',
                selected
                  ? 'bg-surface text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </button>
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">{MODE_OPTIONS[value].hint}</p>
    </div>
  );
}
