import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AttendanceBoardPage } from '@/features/attendance';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Organization attendance' };

export default function OrganizationAttendancePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading organization attendance" />}>
      <AttendanceBoardPage scope="org" />
    </Suspense>
  );
}
