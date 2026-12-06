import { asEmployeeId } from '@hrms/domain';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { EmployeeDetailPage } from '@/features/employees';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Employee' };

export default async function EmployeeDetailRoute({
  params,
}: PageProps<'/employees/[employeeId]'>) {
  const { employeeId } = await params;
  return (
    <Suspense fallback={<LoadingState label="Loading employee" />}>
      <EmployeeDetailPage employeeId={asEmployeeId(decodeURIComponent(employeeId))} />
    </Suspense>
  );
}
