import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CorrectionsPage } from '@/features/attendance';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Attendance corrections' };

export default function AttendanceCorrectionsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading corrections" />}>
      <CorrectionsPage />
    </Suspense>
  );
}
