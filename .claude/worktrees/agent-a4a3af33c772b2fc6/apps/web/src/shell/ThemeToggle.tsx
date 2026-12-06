'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  cn,
} from '@hrms/ui-web';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { THEMES } from '@/providers/ThemeProvider';
import type { ThemePreference } from '@/providers/ThemeProvider';

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

const isThemePreference = (value: string): value is ThemePreference =>
  (THEMES as readonly string[]).includes(value);

const noopSubscribe = () => () => undefined;

/** `false` during SSR and hydration, `true` afterwards (the stored theme is only known on the client). */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** The stored preference once hydrated (`undefined` before), and its setter. */
function useThemePreference() {
  const { theme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const preference: ThemePreference | undefined = hydrated
    ? theme !== undefined && isThemePreference(theme)
      ? theme
      : 'system'
    : undefined;
  return { preference, setTheme };
}

/**
 * Light / dark / system radio items for a DropdownMenu (the topbar menu and the user
 * menu's theme submenu). Each item is named "<Label> theme".
 */
export function ThemeRadioItems() {
  const { preference, setTheme } = useThemePreference();

  return (
    <DropdownMenuRadioGroup
      value={preference ?? ''}
      onValueChange={(value) => {
        if (isThemePreference(value)) setTheme(value);
      }}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <DropdownMenuRadioItem key={value} value={value} aria-label={`${label} theme`}>
          <Icon aria-hidden className="text-muted-foreground" />
          {label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

export interface ThemeToggleProps {
  /**
   * `segmented` (default): three always-visible buttons, used on the public pages.
   * `menu`: one icon button opening a DropdownMenu, used in the topbar.
   */
  variant?: 'segmented' | 'menu';
  className?: string;
}

/** Light / dark / system switcher (next-themes, persisted, no flash). */
export function ThemeToggle({ variant = 'segmented', className }: ThemeToggleProps) {
  const { preference, setTheme } = useThemePreference();

  if (variant === 'menu') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label="Theme" className={className}>
            {/* CSS picks the icon, so the server render and hydration agree. */}
            <Sun aria-hidden className="dark:hidden" />
            <Moon aria-hidden className="hidden dark:block" />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <ThemeRadioItems />
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={cn(
        'border-border bg-surface inline-flex items-center gap-0.5 rounded-md border p-0.5',
        className,
      )}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const pressed = preference === value;
        return (
          <IconButton
            key={value}
            size="sm"
            variant={pressed ? 'primary' : 'ghost'}
            title={`${label} theme`}
            aria-label={`${label} theme`}
            aria-pressed={pressed}
            onClick={() => {
              setTheme(value);
            }}
            className={cn('size-7 shadow-none', !pressed && 'text-muted-foreground')}
          >
            <Icon aria-hidden />
          </IconButton>
        );
      })}
    </div>
  );
}
