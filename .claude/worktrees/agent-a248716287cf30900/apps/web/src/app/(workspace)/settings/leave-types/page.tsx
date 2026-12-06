import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Leave types' };

export default function LeaveTypesPage() {
  return (
    <PlaceholderPage
      title="Leave types"
      description="Leave types offered to employees."
      batch="B27"
    />
  );
}
