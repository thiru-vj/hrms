import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LeaveCalendarPage } from '@/features/leave';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Leave calendar' };

export default function LeaveCalendarRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading calendar" />}>
      <LeaveCalendarPage />
    </Suspense>
  );
}
