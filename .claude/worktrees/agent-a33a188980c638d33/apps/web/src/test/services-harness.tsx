import { ServicesGate, ServicesProvider, createQueryClient, useSessionStore } from '@hrms/app-core';
import type { CreateServicesForMode, DataMode } from '@hrms/app-core';
import { createMemoryStorage } from '@hrms/data-access';
import type { MemoryStorageDriver } from '@hrms/data-access';
import { TooltipProvider } from '@hrms/ui-web';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

/**
 * Component-test harness: the real app-core providers around `ui`, with the services
 * injected by the test (usually `createTestMockAdapter()` from `@hrms/adapter-mock/testing`,
 * which only test files may import).
 */
export interface ServicesHarnessOptions {
  createServicesForMode: CreateServicesForMode;
  initialMode?: DataMode;
  availableModes?: readonly DataMode[];
  storage?: MemoryStorageDriver;
}

export interface ServicesHarness extends RenderResult {
  queryClient: QueryClient;
  storage: MemoryStorageDriver;
}

export function renderWithServices(
  ui: ReactElement,
  options: ServicesHarnessOptions,
): ServicesHarness {
  const queryClient = createQueryClient({
    config: { defaultOptions: { queries: { retry: false } } },
  });
  const storage = options.storage ?? createMemoryStorage();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ServicesProvider
        createServicesForMode={options.createServicesForMode}
        storage={storage}
        initialMode={options.initialMode ?? 'demo'}
        {...(options.availableModes ? { availableModes: options.availableModes } : {})}
      >
        <TooltipProvider>
          <ServicesGate fallback={<p>Starting services</p>} errorFallback={() => children}>
            {children}
          </ServicesGate>
        </TooltipProvider>
      </ServicesProvider>
    </QueryClientProvider>
  );
  return Object.assign(render(ui, { wrapper }), { queryClient, storage });
}

/** Renders the session as text (`data-testid="session"`), for assertions. */
export function SessionProbe() {
  const status = useSessionStore((s) => s.status);
  const mode = useSessionStore((s) => s.mode);
  const persona = useSessionStore((s) => s.user?.personaKey ?? 'none');
  return <output data-testid="session">{`${mode}:${status}:${persona}`}</output>;
}
