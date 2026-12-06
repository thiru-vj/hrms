import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginScreen } from '@/features/auth';

export const metadata: Metadata = { title: 'Sign in' };

/** Sign in: Demo | Live selector, persona cards or the live form (reads `?next=`). */
export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
