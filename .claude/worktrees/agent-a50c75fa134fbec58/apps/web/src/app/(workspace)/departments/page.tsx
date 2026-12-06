import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Departments' };

export default function DepartmentsPage() {
  return (
    <PlaceholderPage
      title="Departments"
      description="Departments, heads and members."
      batch="B15"
    />
  );
}
