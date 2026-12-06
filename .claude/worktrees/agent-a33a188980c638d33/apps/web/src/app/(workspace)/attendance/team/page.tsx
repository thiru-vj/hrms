import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AttendanceBoardPage } from '@/features/attendance';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Team attendance' };

export default function TeamAttendancePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading team attendance" />}>
      <AttendanceBoardPage scope="team" />
    </Suspense>
  );
}
