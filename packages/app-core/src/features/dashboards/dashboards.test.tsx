import { createDashboardsFixture, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import type { PersonaKey } from '@hrms/domain';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../../query/query-client';
import { ServicesGate, ServicesProvider } from '../../services';
import { useCheckIn } from '../attendance';
import { useAdminDashboard, useManagerDashboard, useStaffDashboard } from './queries';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function wrapper(persona: PersonaKey) {
  adapter = await createTestMockAdapter({ seed: createDashboardsFixture });
  await adapter.services.auth.loginAsPersona(persona);
  queryClient = createQueryClient({ config: { defaultOptions: { queries: { retry: false } } } });
  const storage = createMemoryStorage();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ServicesProvider
          createServicesForMode={() => Promise.resolve(adapter.services)}
          storage={storage}
          initialMode="demo"
        >
          <ServicesGate fallback={<p>loading</p>}>{children}</ServicesGate>
        </ServicesProvider>
      </QueryClientProvider>
    );
  };
}

describe('dashboard hooks', () => {
  it('a check-in refreshes the staff dashboard', async () => {
    const Wrapper = await wrapper('staff');
    const { result } = renderHook(
      () => ({ dashboard: useStaffDashboard(), checkIn: useCheckIn() }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.dashboard.data?.monthSummary.present).toBe(3);
    });
    await act(() => result.current.checkIn.mutateAsync(undefined));
    await waitFor(() => {
      expect(result.current.dashboard.data?.monthSummary.present).toBe(4);
    });
    expect(result.current.dashboard.data?.today.canCheckOut).toBe(true);
  });

  it('loads the manager dashboard and surfaces forbidden for the admin one', async () => {
    const Wrapper = await wrapper('manager');
    const { result } = renderHook(
      () => ({ manager: useManagerDashboard(), admin: useAdminDashboard() }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.manager.data?.kpis.teamSize).toBe(3);
    });
    await waitFor(() => {
      expect(result.current.admin.error?.kind).toBe('forbidden');
    });
  });

  it('does not fetch while disabled', async () => {
    const Wrapper = await wrapper('staff');
    const { result } = renderHook(() => useAdminDashboard({ enabled: false }), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe('idle');
    });
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeNull();
  });
});
