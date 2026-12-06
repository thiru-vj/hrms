import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EmployeesListPage } from '@/features/employees';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Employees' };

export default function EmployeesPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading employees" />}>
      <EmployeesListPage />
    </Suspense>
  );
}
