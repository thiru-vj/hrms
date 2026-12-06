import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Work schedules' };

export default function WorkSchedulesPage() {
  return (
    <PlaceholderPage
      title="Work schedules"
      description="Working hours and schedule assignments."
      batch="B17"
    />
  );
}
