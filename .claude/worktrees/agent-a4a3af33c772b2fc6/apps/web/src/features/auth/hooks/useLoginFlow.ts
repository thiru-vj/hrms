'use client';

import {
  useLoginAsPersona,
  useServicesState,
  useSessionActions,
  useSessionStore,
  useSwitchMode,
} from '@hrms/app-core';
import type { DataMode, SessionStatus } from '@hrms/app-core';
import type { AppError } from '@hrms/data-access';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { env } from '@/config/env';
import { routes, safeNextPath } from '@/lib/routes';

export interface AuthRedirect {
  status: SessionStatus;
  /** Where a signed-in user goes: a safe `?next=` path, else the dashboard. */
  target: Route;
}

/**
 * Public auth pages: once a session exists (already signed in, or just signed in), go to
 * `?next=` (same-origin relative paths only) or `/dashboard`.
 */
export function useAuthRedirect(): AuthRedirect {
  const status = useSessionStore((s) => s.status);
  const { status: servicesStatus } = useServicesState();
  const actions = useSessionActions();
  const router = useRouter();
  const searchParams = useSearchParams();
  const target = safeNextPath(searchParams.get('next'), routes.dashboard);

  useEffect(() => {
    if (status === 'idle' && servicesStatus === 'ready') void actions.restore();
  }, [status, servicesStatus, actions]);

  useEffect(() => {
    if (status === 'authenticated') router.replace(target);
  }, [status, target, router]);

  return { status, target };
}

export interface LoginFlow {
  /** Modes offered on this page (`NEXT_PUBLIC_DATA_MODES` unless overridden). */
  modes: readonly DataMode[];
  /** The selected mode (the one whose services are built or building). */
  mode: DataMode;
  /** Services of the selected mode: building, ready, or failed (`error`). */
  servicesStatus: 'loading' | 'ready' | 'error';
  servicesError: AppError | null;
  retry: () => Promise<void>;
  /** Change mode: rebuilds the services (and remembers the choice as `hrms.mode`). */
  selectMode: (mode: DataMode) => void;
  switching: boolean;
  /** Demo sign-in (the live form owns its own `useLogin`). */
  loginAsPersona: ReturnType<typeof useLoginAsPersona>;
}

/** State and actions of the login page (mode selector, persona cards, live form). */
export function useLoginFlow(modes: readonly DataMode[] = env.dataModes): LoginFlow {
  const services = useServicesState();
  const switchMode = useSwitchMode();
  const loginAsPersona = useLoginAsPersona();

  return {
    modes,
    mode: services.mode,
    servicesStatus: services.status,
    servicesError: services.error,
    retry: services.retry,
    selectMode: (mode) => {
      if (mode === services.mode && services.status !== 'error') return;
      loginAsPersona.reset();
      // A failed build is reported through the services state; nothing to catch here.
      switchMode.mutate(mode);
    },
    switching: switchMode.isPending,
    loginAsPersona,
  };
}
