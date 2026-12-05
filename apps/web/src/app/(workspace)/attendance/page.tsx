import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'My attendance' };

export default function AttendancePage() {
  return (
    <PlaceholderPage
      title="My attendance"
      description="Today's check-in, this month's calendar and your history."
      batch="B18"
    />
  );
}
