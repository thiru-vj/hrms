import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MyLeavePage } from '@/features/leave';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'My leave' };

export default function LeavePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading leave" />}>
      <MyLeavePage />
    </Suspense>
  );
}
