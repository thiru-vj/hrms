import { Button } from '@hrms/ui-web';
import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { StatusScreen } from '@/shared/components/StatusScreen';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      code="404"
      title="Page not found"
      description="The page you are looking for does not exist or you do not have access to it."
      action={
        <Button asChild>
          <Link href={routes.dashboard}>Back to dashboard</Link>
        </Button>
      }
    />
  );
}
