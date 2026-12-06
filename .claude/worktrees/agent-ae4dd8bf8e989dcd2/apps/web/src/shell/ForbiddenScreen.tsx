import { Button } from '@hrms/ui-web';
import { ShieldX } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { StatusScreen } from '@/shared/components/StatusScreen';

/** The 403 screen: the `/forbidden` page, and what `PermissionGuard` renders in place. */
export function ForbiddenScreen() {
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
