import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DepartmentDetail } from '@/features/departments';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Department' };

export default async function DepartmentDetailRoute({
  params,
}: PageProps<'/departments/[departmentId]'>) {
  const { departmentId } = await params;
  return (
    <Suspense fallback={<LoadingState label="Loading department" />}>
      <DepartmentDetail departmentId={decodeURIComponent(departmentId)} />
    </Suspense>
  );
}
