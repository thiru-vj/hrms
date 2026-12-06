import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'New employee' };

export default function NewEmployeePage() {
  return (
    <PlaceholderPage
      title="New employee"
      description="Add an employee: personal, employment and access details."
      batch="B14"
    />
  );
}
