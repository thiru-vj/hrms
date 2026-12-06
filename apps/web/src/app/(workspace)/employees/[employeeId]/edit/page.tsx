import { asEmployeeId } from '@hrms/domain';
import type { Metadata } from 'next';
import { EditEmployeePage } from '@/features/employees';

export const metadata: Metadata = { title: 'Edit employee' };

export default async function EditEmployeeRoute({
  params,
}: PageProps<'/employees/[employeeId]/edit'>) {
  const { employeeId } = await params;
  return <EditEmployeePage employeeId={asEmployeeId(decodeURIComponent(employeeId))} />;
}
