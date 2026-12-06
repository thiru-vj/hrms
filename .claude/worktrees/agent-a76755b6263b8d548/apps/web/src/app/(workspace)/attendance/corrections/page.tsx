import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Attendance corrections' };

export default function AttendanceCorrectionsPage() {
  return (
    <PlaceholderPage
      title="Attendance corrections"
      description="Your correction requests and the team review queue."
      batch="B19"
    />
  );
}
