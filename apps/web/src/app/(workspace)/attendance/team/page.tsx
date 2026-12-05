import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Team attendance' };

export default function TeamAttendancePage() {
  return (
    <PlaceholderPage
      title="Team attendance"
      description="Attendance of your team by date."
      batch="B19"
    />
  );
}
