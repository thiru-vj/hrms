import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Designations' };

export default function DesignationsPage() {
  return (
    <PlaceholderPage
      title="Designations"
      description="Job titles and their hierarchy."
      batch="B16"
    />
  );
}
