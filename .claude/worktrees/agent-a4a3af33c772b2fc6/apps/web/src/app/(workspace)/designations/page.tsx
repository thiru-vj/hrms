import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DesignationsPage } from '@/features/designations';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Designations' };

export default function DesignationsRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading designations" />}>
      <DesignationsPage />
    </Suspense>
  );
}
