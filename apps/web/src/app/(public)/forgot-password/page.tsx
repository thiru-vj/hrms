import type { Metadata } from 'next';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { AuthPlaceholder } from '@/shared/components/AuthPlaceholder';

export const metadata: Metadata = { title: 'Forgot password' };

/** TODO(B10): render `<ForgotPasswordForm/>` from `@/features/auth`. */
export default function ForgotPasswordPage() {
  return (
    <AuthPlaceholder
      title="Forgot password"
      description="Request a link to reset your password."
      batch="B10"
    >
      <Link
        href={routes.login()}
        className="text-primary block text-center text-sm hover:underline"
      >
        Back to sign in
      </Link>
    </AuthPlaceholder>
  );
}
