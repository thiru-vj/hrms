import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MyAttendancePage } from '@/features/attendance';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'My attendance' };

export default function AttendancePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading your attendance" />}>
      <MyAttendancePage />
    </Suspense>
  );
}
