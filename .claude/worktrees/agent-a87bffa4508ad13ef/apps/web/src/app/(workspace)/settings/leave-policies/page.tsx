import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Leave policies' };

export default function LeavePoliciesPage() {
  return (
    <PlaceholderPage
      title="Leave policies"
      description="Accrual and entitlement rules per leave type."
      batch="B27"
    />
  );
}
