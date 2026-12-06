import type { Metadata } from 'next';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';

export const metadata: Metadata = { title: 'Audit logs' };

export default function AuditLogsPage() {
  return (
    <PlaceholderPage
      title="Audit logs"
      description="Filterable audit trail with change details."
      batch="B26"
    />
  );
}
