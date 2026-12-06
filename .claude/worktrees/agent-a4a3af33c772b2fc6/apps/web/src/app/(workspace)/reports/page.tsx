import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Reports' };

export default function ReportsPage() {
  return (
    <PlaceholderPage
      title="Reports"
      description="Report catalogue with filters, preview and CSV export."
      batch="B24"
    />
  );
}
