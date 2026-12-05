import type { Metadata } from 'next';
import Link from 'next/link';
import { env } from '@/config/env';
import { routes } from '@/lib/routes';
import { AuthPlaceholder } from '@/shared/components/AuthPlaceholder';

export const metadata: Metadata = { title: 'Sign in' };

/** TODO(B10): render `<LoginScreen/>` from `@/features/auth` (mode selector, personas, live form). */
export default function LoginPage() {
  return (
    <AuthPlaceholder
      title="Sign in"
      description={`Enabled modes: ${env.dataModes.join(', ')} (default: ${env.defaultMode}).`}
      batch="B10"
    >
      <div className="flex flex-col gap-2 text-sm">
        <Link
          href={routes.dashboard}
          className="bg-primary text-primary-foreground focus-visible:ring-ring inline-flex h-9 items-center justify-center rounded-md px-4 font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Continue to the workspace
        </Link>
        <Link href={routes.forgotPassword} className="text-primary text-center hover:underline">
          Forgot password?
        </Link>
      </div>
    </AuthPlaceholder>
  );
}
