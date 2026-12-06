import {
  FIXTURE_IDS,
  createFixtureDataset,
  createTestMockAdapter,
  fixtureOrgExtras,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../query/query-client';
import { ServicesGate, ServicesProvider } from '../services';
import {
  useCreateDepartment,
  useDeactivateDepartment,
  useDepartmentMembers,
  useDepartments,
} from './departments';
import { useCreateHoliday, useHolidays } from './holidays';
import { useSchedules, useUpdateSchedule } from './schedules';

/** Group B (B15–B17) hooks against the mock adapter. */

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function wrapper(persona: 'admin' | 'staff' = 'admin') {
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(fixtureOrgExtras()),
  });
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
          <ServicesGate fallback={null}>{children}</ServicesGate>
        </ServicesProvider>
      </QueryClientProvider>
    );
  };
}

describe('department hooks', () => {
  it('lists, creates (refreshing the list) and surfaces conflicts as AppError', async () => {
    const Wrapper = await wrapper();
    const { result } = renderHook(
      () => ({
        list: useDepartments({}),
        create: useCreateDepartment(),
        deactivate: useDeactivateDepartment(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.list.data?.page.totalElements).toBe(3);
    });
    await act(async () => {
      await result.current.create.mutateAsync({
        code: 'OPS',
        name: 'Operations',
        description: null,
        parentId: null,
        headEmployeeId: null,
      });
    });
    await waitFor(() => {
      expect(result.current.list.data?.page.totalElements).toBe(4);
    });
    await act(async () => {
      await result.current.deactivate
        .mutateAsync({ id: FIXTURE_IDS.departments.engineering, input: { version: 1 } })
        .catch(() => undefined);
    });
    await waitFor(() => {
      expect(result.current.deactivate.error?.code).toBe('DEPARTMENT_HAS_ACTIVE_MEMBERS');
    });
  });

  it('pages department members', async () => {
    const Wrapper = await wrapper('staff');
    const { result } = renderHook(
      () => useDepartmentMembers(FIXTURE_IDS.departments.engineering, { size: 2 }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.data?.items).toHaveLength(2);
    });
  });
});

describe('holiday and schedule hooks', () => {
  it('a new holiday refreshes the year list', async () => {
    const Wrapper = await wrapper();
    const { result } = renderHook(
      () => ({ list: useHolidays({ year: 2026 }), create: useCreateHoliday() }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.list.data).toHaveLength(2);
    });
    await act(async () => {
      await result.current.create.mutateAsync({
        date: '2026-12-28',
        name: 'Winter Break',
        type: 'PUBLIC',
        description: null,
      });
    });
    await waitFor(() => {
      expect(result.current.list.data).toHaveLength(3);
    });
  });

  it('switching the default schedule refreshes the list', async () => {
    const Wrapper = await wrapper();
    const { result } = renderHook(() => ({ list: useSchedules(), update: useUpdateSchedule() }), {
      wrapper: Wrapper,
    });
    await waitFor(() => {
      expect(result.current.list.data?.[0]?.name).toBe('General');
    });
    const early = result.current.list.data?.[1];
    if (!early) throw new Error('missing schedule');
    await act(async () => {
      await result.current.update.mutateAsync({
        id: early.id,
        input: { ...early, isDefault: true, version: early.version },
      });
    });
    await waitFor(() => {
      expect(result.current.list.data?.[0]?.name).toBe('Early');
    });
  });
});
