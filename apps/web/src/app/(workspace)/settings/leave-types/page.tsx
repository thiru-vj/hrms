import type { Metadata } from 'next';
import { LeaveTypesPage } from '@/features/settings';

export const metadata: Metadata = { title: 'Leave types' };

export default function LeaveTypesRoute() {
  return <LeaveTypesPage />;
}
