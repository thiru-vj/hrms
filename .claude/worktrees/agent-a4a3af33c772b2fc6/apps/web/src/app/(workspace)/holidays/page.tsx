import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HolidaysPage } from '@/features/holidays';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Holidays' };

export default function HolidaysRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading holidays" />}>
      <HolidaysPage />
    </Suspense>
  );
}
