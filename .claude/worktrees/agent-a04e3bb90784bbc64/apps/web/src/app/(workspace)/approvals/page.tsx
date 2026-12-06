import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Approvals' };

export default function ApprovalsPage() {
  return (
    <PlaceholderPage
      title="Approvals"
      description="Pending leave approvals and decision history."
      batch="B21"
    />
  );
}
