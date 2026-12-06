import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Edit employee' };

export default async function EditEmployeePage({
  params,
}: PageProps<'/employees/[employeeId]/edit'>) {
  const { employeeId } = await params;
  return (
    <PlaceholderPage title="Edit employee" description={`employeeId: ${employeeId}`} batch="B14" />
  );
}
