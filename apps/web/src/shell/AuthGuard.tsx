'use client';

import { useServicesState, useSessionActions, useSessionStore } from '@hrms/app-core';
import { Skeleton } from '@hrms/ui-web';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { routes } from '@/lib/routes';
import { consumeIntentionalSignOut } from './sign-out-intent';

/** Placeholder of the workspace chrome while the session is restored. */
export function WorkspaceSkeleton() {
  return (
    <div role="status" aria-label="Restoring your session" className="flex min-h-dvh">
      <div className="border-border bg-surface hidden w-64 shrink-0 flex-col gap-3 border-r p-4 lg:flex">
        <Skeleton className="h-8 w-32" />
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
      <div className="flex flex-1 flex-col">
        <div className="border-border bg-surface flex h-14 items-center gap-3 border-b px-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="ml-auto size-8 rounded-full" />
        </div>
        <div className="flex flex-col gap-4 p-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * Signed-in area guard (doc 11 §8.4, same in both modes). Restores the session if nothing
 * has checked it yet, shows a skeleton meanwhile, and sends anonymous users to
 * `/login?next=<current path>`.
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const status = useSessionStore((s) => s.status);
  const { status: servicesStatus } = useServicesState();
  const actions = useSessionActions();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // `ServicesProvider` restores on start; this covers a session that was never checked.
    if (status === 'idle' && servicesStatus === 'ready') void actions.restore();
  }, [status, servicesStatus, actions]);

  useEffect(() => {
    if (status !== 'anonymous') return;
    if (consumeIntentionalSignOut()) {
      router.replace(routes.login());
      return;
    }
    const next = `${pathname}${window.location.search}`;
    router.replace(routes.login({ next }));
  }, [status, pathname, router]);

  if (status !== 'authenticated') return <WorkspaceSkeleton />;
  return <>{children}</>;
}
