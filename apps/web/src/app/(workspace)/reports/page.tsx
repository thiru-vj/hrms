import type { Metadata } from 'next';
import { ReportsCatalogPage } from '@/features/reports';

export const metadata: Metadata = { title: 'Reports' };

export default function ReportsRoute() {
  return <ReportsCatalogPage />;
}
