import type { ReactNode } from 'react';
import { appConfig } from '@/config/app.config';
import { ThemeToggle } from '@/shell/ThemeToggle';

/**
 * Auth layout: centered card on the background color with the brand mark and a
 * theme toggle (doc 08 §1). TODO(post-merge): use Card from @hrms/ui-web.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <span className="text-foreground text-lg font-semibold tracking-tight">
          {appConfig.name}
        </span>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="border-border bg-surface w-full max-w-md rounded-xl border p-8 shadow-sm">
          {children}
        </div>
      </main>
    </div>
  );
}
