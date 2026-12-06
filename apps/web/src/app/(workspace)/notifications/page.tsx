import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NotificationsPage as NotificationsScreen } from '@/features/notifications';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading notifications" />}>
      <NotificationsScreen />
    </Suspense>
  );
}
