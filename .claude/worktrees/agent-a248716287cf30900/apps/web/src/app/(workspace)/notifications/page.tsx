import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsPage() {
  return (
    <PlaceholderPage title="Notifications" description="All your notifications." batch="B25" />
  );
}
