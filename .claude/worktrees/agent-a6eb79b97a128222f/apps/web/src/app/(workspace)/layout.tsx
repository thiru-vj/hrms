import type { ReactNode } from 'react';
import { AppShell } from '@/shell/AppShell';

/** Signed-in area: every page renders inside the AppShell. */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    // TODO(B10): wrap in <AuthGuard> (from '@/shell/AuthGuard'): anonymous users go to /login?next=…
    <AppShell>{children}</AppShell>
  );
}
