import { Toaster as Sonner, type ToasterProps } from 'sonner';
import type { CSSProperties } from 'react';

export { toast } from 'sonner';
export type { ToasterProps } from 'sonner';

/** Sonner's CSS variables mapped to our tokens, for plain and `richColors` toasts. */
const tokenStyle = {
  '--normal-bg': 'var(--surface)',
  '--normal-text': 'var(--foreground)',
  '--normal-border': 'var(--border)',
  '--success-bg': 'var(--secondary-soft)',
  '--success-text': 'var(--secondary-strong)',
  '--success-border': 'var(--secondary)',
  '--warning-bg': 'var(--tertiary-soft)',
  '--warning-text': 'var(--tertiary-strong)',
  '--warning-border': 'var(--tertiary)',
  '--error-bg': 'var(--destructive-soft)',
  '--error-text': 'var(--destructive-strong)',
  '--error-border': 'var(--destructive)',
  '--info-bg': 'var(--primary-soft)',
  '--info-text': 'var(--primary)',
  '--info-border': 'var(--primary)',
  '--border-radius': 'var(--radius-md)',
  zIndex: 'var(--z-toast)',
} as CSSProperties;

/**
 * Mount once near the root. Pass the resolved theme from next-themes
 * (`theme={resolvedTheme}`) so sonner's own chrome matches; colors come from tokens either way.
 */
export function Toaster({ theme = 'system', style, toastOptions, ...props }: ToasterProps) {
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      style={{ ...tokenStyle, ...style }}
      toastOptions={{
        ...toastOptions,
        classNames: {
          description: 'text-muted-foreground',
          actionButton: 'bg-primary! text-primary-foreground!',
          cancelButton: 'bg-elevated! text-foreground!',
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  );
}
