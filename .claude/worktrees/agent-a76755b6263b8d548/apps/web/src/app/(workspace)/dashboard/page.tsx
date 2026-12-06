import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return (
    <PlaceholderPage
      title="Dashboard"
      description="Role-specific overview: KPIs, attendance and leave at a glance."
      batch="B23"
    />
  );
}
