import { Button } from '@hrms/ui-web';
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
      <div className="flex flex-col gap-2">
        <Button asChild>
          <Link href={routes.dashboard}>Continue to the workspace</Link>
        </Button>
        <Button asChild variant="link" size="sm">
          <Link href={routes.forgotPassword}>Forgot password?</Link>
        </Button>
      </div>
    </AuthPlaceholder>
  );
}
