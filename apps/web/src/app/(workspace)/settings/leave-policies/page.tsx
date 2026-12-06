import type { Metadata } from 'next';
import { LeavePoliciesPage } from '@/features/settings';

export const metadata: Metadata = { title: 'Leave policies' };

export default function LeavePoliciesRoute() {
  return <LeavePoliciesPage />;
}
