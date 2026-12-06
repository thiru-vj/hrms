import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ApprovalsPage } from '@/features/approvals';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Approvals' };

export default function ApprovalsRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading approvals" />}>
      <ApprovalsPage />
    </Suspense>
  );
}
