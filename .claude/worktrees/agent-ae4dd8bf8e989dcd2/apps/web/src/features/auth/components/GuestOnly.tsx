'use client';

import { Spinner } from '@hrms/ui-web';
import type { ReactNode } from 'react';
import { useAuthRedirect } from '../hooks/useLoginFlow';

/**
 * Content for signed-out users only (login, forgot / reset password). Signed-in users are
 * sent to `?next=` or the dashboard; a spinner shows while the session is checked.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuthRedirect();

  if (status !== 'anonymous') {
    return (
      <div className="text-muted-foreground flex min-h-48 items-center justify-center gap-2 text-sm">
        <Spinner
          size="sm"
          label={status === 'authenticated' ? 'Opening your workspace' : 'Checking your session'}
        />
        <span aria-hidden>
          {status === 'authenticated' ? 'Opening your workspace…' : 'Checking your session…'}
        </span>
      </div>
    );
  }
  return <>{children}</>;
}
