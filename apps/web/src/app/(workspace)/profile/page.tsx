import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProfilePage } from '@/features/profile';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'My profile' };

export default function ProfileRoute() {
  return (
    <Suspense fallback={<LoadingState label="Loading your profile" />}>
      <ProfilePage />
    </Suspense>
  );
}
