import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Employee' };

export default async function EmployeeDetailPage({ params }: PageProps<'/employees/[employeeId]'>) {
  const { employeeId } = await params;
  return <PlaceholderPage title="Employee" description={`employeeId: ${employeeId}`} batch="B14" />;
}
