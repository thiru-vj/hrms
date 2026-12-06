import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DepartmentsPage } from '@/features/departments';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Departments' };

export default function DepartmentsRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading departments" />}>
      <DepartmentsPage />
    </Suspense>
  );
}
