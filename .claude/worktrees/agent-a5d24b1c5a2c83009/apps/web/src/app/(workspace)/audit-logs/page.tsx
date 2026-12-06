import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuditLogsPage as AuditLogsScreen } from '@/features/audit';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Audit logs' };

/** Admin only: the workspace layout's PermissionGuard enforces `audit:read` for this path. */
export default function AuditLogsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading audit logs" />}>
      <AuditLogsScreen />
    </Suspense>
  );
}
