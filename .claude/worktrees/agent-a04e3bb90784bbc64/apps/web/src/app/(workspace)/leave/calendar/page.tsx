import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Leave calendar' };

export default function LeaveCalendarPage() {
  return (
    <PlaceholderPage
      title="Leave calendar"
      description="Who is away, for you, your team or the organization."
      batch="B22"
    />
  );
}
