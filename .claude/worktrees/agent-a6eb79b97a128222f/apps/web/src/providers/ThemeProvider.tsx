'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { appConfig } from '@/config/app.config';

export const THEMES = ['light', 'dark', 'system'] as const;
export type ThemePreference = (typeof THEMES)[number];

/**
 * next-themes with the `class` strategy (`.dark` on <html>), light / dark / system,
 * persisted in localStorage and applied by an inline script before paint (no flash).
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      themes={['light', 'dark']}
      defaultTheme="system"
      enableSystem
      enableColorScheme
      disableTransitionOnChange
      storageKey={appConfig.themeStorageKey}
    >
      {children}
    </NextThemesProvider>
  );
}
