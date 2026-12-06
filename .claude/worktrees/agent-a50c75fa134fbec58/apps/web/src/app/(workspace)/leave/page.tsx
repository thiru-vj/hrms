import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'My leave' };

export default function LeavePage() {
  return (
    <PlaceholderPage
      title="My leave"
      description="Balances, apply for leave and track your requests."
      batch="B20"
    />
  );
}
