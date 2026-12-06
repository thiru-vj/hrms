import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Organization attendance' };

export default function OrganizationAttendancePage() {
  return (
    <PlaceholderPage
      title="Organization attendance"
      description="Organization-wide attendance with filters."
      batch="B19"
    />
  );
}
