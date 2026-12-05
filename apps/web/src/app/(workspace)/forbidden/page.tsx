import { Button } from '@hrms/ui-web';
import { ShieldX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { StatusScreen } from '@/shared/components/StatusScreen';

export const metadata: Metadata = { title: 'Access denied' };

/** 403: `PermissionGuard` (B10) sends users here. `/403` redirects here (next.config.ts). */
export default function ForbiddenPage() {
  return (
    <StatusScreen
      icon={ShieldX}
      code="403"
      title="Access denied"
      description="You do not have permission to view this page. Ask an administrator if you think this is a mistake."
      action={
        <Button asChild>
          <Link href={routes.dashboard}>Back to dashboard</Link>
        </Button>
      }
    />
  );
}
