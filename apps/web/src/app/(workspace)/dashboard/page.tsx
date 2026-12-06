import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DashboardPage } from '@/features/dashboards';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading dashboard" />}>
      <DashboardPage />
    </Suspense>
  );
}
