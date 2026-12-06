'use client';

import { Toaster } from '@hrms/ui-web';
import { useTheme } from 'next-themes';

/**
 * Mounts the single sonner `<Toaster/>` (from @hrms/ui-web) for the whole app. Toasts are
 * raised with `toast()` from `@hrms/ui-web`; colors come from the tokens, and the resolved
 * theme keeps sonner's own chrome (close button, icons) in step with light / dark.
 */
export function ToastProvider() {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' || resolvedTheme === 'light' ? resolvedTheme : 'system';

  return <Toaster theme={theme} position="bottom-right" closeButton />;
}
