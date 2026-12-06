import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Report' };

export default async function ReportPage({ params }: PageProps<'/reports/[reportType]'>) {
  const { reportType } = await params;
  return <PlaceholderPage title="Report" description={`reportType: ${reportType}`} batch="B24" />;
}
