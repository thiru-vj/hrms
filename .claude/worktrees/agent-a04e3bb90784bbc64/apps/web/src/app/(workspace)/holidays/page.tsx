import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Holidays' };

export default function HolidaysPage() {
  return <PlaceholderPage title="Holidays" description="Company holiday calendar." batch="B17" />;
}
