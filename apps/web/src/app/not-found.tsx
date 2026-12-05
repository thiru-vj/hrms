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
