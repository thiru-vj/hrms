import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'My profile' };

export default function ProfilePage() {
  return (
    <PlaceholderPage
      title="My profile"
      description="Your details, editable fields and account security."
      batch="B12"
    />
  );
}
