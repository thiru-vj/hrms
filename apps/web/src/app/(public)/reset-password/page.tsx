import { Button } from '@hrms/ui-web';
import type { Metadata } from 'next';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { AuthPlaceholder } from '@/shared/components/AuthPlaceholder';

export const metadata: Metadata = { title: 'Reset password' };

/** TODO(B10): render `<ResetPasswordForm/>` from `@/features/auth` (reads `?token=`). */
export default function ResetPasswordPage() {
  return (
    <AuthPlaceholder title="Reset password" description="Choose a new password." batch="B10">
      <Button asChild variant="link" size="sm" className="w-full">
        <Link href={routes.login()}>Back to sign in</Link>
      </Button>
    </AuthPlaceholder>
  );
}
