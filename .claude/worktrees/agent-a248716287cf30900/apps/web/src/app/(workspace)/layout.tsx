import type { ReactNode } from 'react';
import { AppShell } from '@/shell/AppShell';
import { AuthGuard } from '@/shell/AuthGuard';
import { PermissionGuard } from '@/shell/PermissionGuard';

/**
 * Signed-in area: anonymous users go to `/login?next=…` (AuthGuard); every page renders
 * inside the AppShell, and pages the user may not open show the 403 screen (PermissionGuard,
 * rules from `shell/navigation.ts`).
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <AppShell>
        <PermissionGuard>{children}</PermissionGuard>
      </AppShell>
    </AuthGuard>
  );
}
