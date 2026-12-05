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
        <Link
          href={routes.dashboard}
          className="bg-primary text-primary-foreground focus-visible:ring-ring inline-flex h-9 items-center rounded-md px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Back to dashboard
        </Link>
      }
    />
  );
}
