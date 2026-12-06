'use client';

import { Button } from '@hrms/ui-web';
import type { LucideIcon } from 'lucide-react';

export interface ViewToggleOption<V extends string> {
  value: V;
  label: string;
  icon: LucideIcon;
}

export interface ViewToggleProps<V extends string> {
  /** Accessible name of the group, e.g. "View". */
  label: string;
  value: V;
  options: readonly ViewToggleOption<V>[];
  onChange: (value: V) => void;
}

/** Segmented "Table / Tree" switch (toggle buttons with `aria-pressed`). */
export function ViewToggle<V extends string>({
  label,
  value,
  options,
  onChange,
}: ViewToggleProps<V>) {
  return (
    <div role="group" aria-label={label} className="border-input flex rounded-md border p-0.5">
      {options.map((option) => {
        const Icon = option.icon;
        const active = option.value === value;
        return (
          <Button
            key={option.value}
            size="sm"
            variant={active ? 'outline' : 'ghost'}
            aria-pressed={active}
            className={active ? 'shadow-none' : 'text-muted-foreground'}
            onClick={() => {
              onChange(option.value);
            }}
          >
            <Icon aria-hidden />
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
