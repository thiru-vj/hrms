import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Company settings' };

export default function CompanySettingsPage() {
  return (
    <PlaceholderPage
      title="Company settings"
      description="Company name, time zone, leave year and weekend days."
      batch="B27"
    />
  );
}
