import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ReportPage, isReportType } from '@/features/reports';
import { LoadingState } from '@/shared/components';

export const metadata: Metadata = { title: 'Report' };

export default async function ReportRoute({ params }: PageProps<'/reports/[reportType]'>) {
  const { reportType } = await params;
  const type = decodeURIComponent(reportType);
  if (!isReportType(type)) notFound();
  return (
    <Suspense fallback={<LoadingState label="Loading report" />}>
      <ReportPage type={type} />
    </Suspense>
  );
}
