import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Department' };

export default async function DepartmentDetailPage({
  params,
}: PageProps<'/departments/[departmentId]'>) {
  const { departmentId } = await params;
  return (
    <PlaceholderPage title="Department" description={`departmentId: ${departmentId}`} batch="B15" />
  );
}
