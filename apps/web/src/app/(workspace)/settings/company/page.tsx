import type { Metadata } from 'next';
import { CompanySettingsPage } from '@/features/settings';

export const metadata: Metadata = { title: 'Company settings' };

export default function CompanySettingsRoute() {
  return <CompanySettingsPage />;
}
