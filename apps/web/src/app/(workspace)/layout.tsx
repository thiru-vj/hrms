import Link from 'next/link';
import type { ReactNode } from 'react';
import { appConfig } from '@/config/app.config';
import { routes } from '@/lib/routes';
import { TemporaryNav } from '@/shell/TemporaryNav';
import { ThemeToggle } from '@/shell/ThemeToggle';

/**
 * TEMP: minimal workspace frame (sidebar + topbar + content).
 * TODO(post-merge): replace the whole body with
 *   <AuthGuard><AppShell>{children}</AppShell></AuthGuard>
 * from `@/shell` (AppShell built on @hrms/ui-web; AuthGuard in B10).
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside className="border-border bg-surface hidden w-64 shrink-0 flex-col gap-6 border-r p-4 lg:flex">
        <Link
          href={routes.dashboard}
          className="text-foreground px-2 text-lg font-semibold tracking-tight"
        >
          {appConfig.name}
        </Link>
        <TemporaryNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-border bg-surface flex h-14 items-center justify-between gap-4 border-b px-4 lg:px-6">
          {/* Below lg the nav collapses into a native disclosure (the AppShell uses a sheet). */}
          <details className="relative lg:hidden">
            <summary className="text-foreground cursor-pointer font-semibold">
              {appConfig.name}
            </summary>
            <div className="border-border bg-surface absolute top-full left-0 z-50 mt-2 max-h-[80dvh] w-64 overflow-y-auto rounded-lg border p-3 shadow-lg">
              <TemporaryNav />
            </div>
          </details>
          <span className="text-muted-foreground hidden text-sm lg:inline">Workspace</span>
          <ThemeToggle />
        </header>
        <main
          id="main-content"
          className="mx-auto w-full flex-1 px-4 py-6 lg:px-8"
          style={{ maxWidth: appConfig.contentMaxWidth }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
