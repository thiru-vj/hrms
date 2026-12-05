'use client';

import {
  ServicesGate,
  ServicesProvider,
  createQueryClient,
  useServicesState,
  useSessionActions,
} from '@hrms/app-core';
import type { AppError } from '@hrms/data-access';
import { Button, Spinner } from '@hrms/ui-web';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ServerCrash } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { env } from '@/config/env';
import { isPublicPath, routes } from '@/lib/routes';
import { applyDemoFault, createServicesForMode } from '@/lib/services';
import { webStorage } from '@/lib/storage';
import { StatusScreen } from '@/shared/components/StatusScreen';

const showDevtools = process.env.NODE_ENV === 'development';

/** Full-screen spinner while the services for the mode are built (adapter chunk + data). */
export function ServicesLoadingScreen() {
  return (
    <div className="text-muted-foreground flex min-h-dvh items-center justify-center gap-3 text-sm">
      <Spinner size="lg" label="Starting the workspace" />
      <span aria-hidden>Starting the workspace…</span>
    </div>
  );
}

interface ServicesErrorScreenProps {
  error: AppError;
  retry: () => Promise<void>;
}

/** The services could not be built (e.g. live backend unreachable): retry or use demo. */
export function ServicesErrorScreen({ error, retry }: ServicesErrorScreenProps) {
  const { mode } = useServicesState();
  const actions = useSessionActions();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const canUseDemo = mode !== 'demo' && env.dataModes.includes('demo');

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      // The error is in the services state; this screen re-renders with it.
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="bg-background min-h-dvh">
      <StatusScreen
        icon={ServerCrash}
        title={
          error.code === 'LIVE_NOT_CONFIGURED'
            ? 'Live backend not configured'
            : 'Server unavailable'
        }
        description={
          <>
            <p>{error.message}</p>
            {error.correlationId ? (
              <p className="mt-2 font-mono text-xs">Reference: {error.correlationId}</p>
            ) : null}
          </>
        }
        action={
          <>
            <Button disabled={busy} onClick={() => void run(retry)}>
              Try again
            </Button>
            {canUseDemo ? (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await actions.switchMode('demo');
                    router.replace(routes.login());
                  })
                }
              >
                Try demo mode
              </Button>
            ) : null}
          </>
        }
      />
    </main>
  );
}

/** Applies `?demoFault=network|server|slow` (doc 11 §5.2) whenever demo services are built. */
function DemoFaultSync() {
  const { services, mode } = useServicesState();
  useEffect(() => {
    if (!services || mode !== 'demo') return;
    const value = new URLSearchParams(window.location.search).get('demoFault');
    if (value === null) return;
    void applyDemoFault(services, value);
  }, [services, mode]);
  return null;
}

/**
 * Binds app-core to the composition root (`src/lib/services.ts`):
 * `QueryClientProvider` → `ServicesProvider` (mode, storage, session) → `ServicesGate`.
 *
 * While the services build, a spinner screen is shown. When the build fails, the public
 * pages still render (the login page explains the problem inline and offers demo mode);
 * workspace pages show an error screen with "Try again".
 */
export function ServicesBridge({ children }: { children: ReactNode }) {
  // One client per browser session; useState keeps it stable across re-renders.
  const [queryClient] = useState(() => createQueryClient());
  const pathname = usePathname();

  return (
    <QueryClientProvider client={queryClient}>
      <ServicesProvider
        createServicesForMode={createServicesForMode}
        storage={webStorage}
        initialMode={env.defaultMode}
        availableModes={env.dataModes}
      >
        <DemoFaultSync />
        <ServicesGate
          fallback={<ServicesLoadingScreen />}
          errorFallback={(error, retry) =>
            isPublicPath(pathname) ? children : <ServicesErrorScreen error={error} retry={retry} />
          }
        >
          {children}
        </ServicesGate>
      </ServicesProvider>
      {showDevtools ? (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
      ) : null}
    </QueryClientProvider>
  );
}
