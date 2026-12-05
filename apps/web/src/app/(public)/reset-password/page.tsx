import type { Metadata } from 'next';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { AuthPlaceholder } from '@/shared/components/AuthPlaceholder';

export const metadata: Metadata = { title: 'Reset password' };

/** TODO(B10): render `<ResetPasswordForm/>` from `@/features/auth` (reads `?token=`). */
export default function ResetPasswordPage() {
  return (
    <AuthPlaceholder title="Reset password" description="Choose a new password." batch="B10">
      <Link
        href={routes.login()}
        className="text-primary block text-center text-sm hover:underline"
      >
        Back to sign in
      </Link>
    </AuthPlaceholder>
  );
}
