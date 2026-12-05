import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Employees' };

export default function EmployeesPage() {
  return (
    <PlaceholderPage
      title="Employees"
      description="Search, filter and browse the employee directory."
      batch="B13"
    />
  );
}
