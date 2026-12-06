import {
  FIXTURE_LEAVE_IDS,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import type { LeavePreviewInput } from '@hrms/data-access';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../../query/query-client';
import { ServicesGate, ServicesProvider } from '../../services';
import { useCreateDepartment } from '../departments';
import { useCreateDesignation } from '../designations';
import { useEmployeeLookups } from '../employees';
import { useLeavePreview } from '../leave';
import { useUpdateCompanySettings } from './mutations';
import { useCompanySettings } from './queries';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function setup(persona: 'staff' | 'admin' = 'admin') {
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(createLeaveFixture()),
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

/** Monday 14 – Friday 18 Dec 2026. */
const WEEK: LeavePreviewInput = {
  leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
  startDate: '2026-12-14',
  endDate: '2026-12-18',
  startSession: 'FULL',
  endSession: 'FULL',
};

describe('settings hooks (B27)', () => {
  it('updating the weekend refreshes the settings and an open leave preview', async () => {
    const Wrapper = await setup();
    const { result } = renderHook(
      () => ({
        settings: useCompanySettings(),
        preview: useLeavePreview(WEEK),
        update: useUpdateCompanySettings(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.preview.data?.days).toBe(5);
    });
    const settings = result.current.settings.data;
    if (!settings) throw new Error('settings not loaded');

    await act(async () => {
      await result.current.update.mutateAsync({
        name: settings.name,
        timeZone: settings.timeZone,
        countryCode: settings.countryCode,
        leaveYearStartMonth: settings.leaveYearStartMonth,
        weekendDays: [5, 6, 7],
        weekStartsOn: settings.weekStartsOn,
        version: settings.version,
      });
    });
    await waitFor(() => {
      expect(result.current.settings.data?.weekendDays).toEqual([5, 6, 7]);
      expect(result.current.preview.data?.days).toBe(4);
    });
  });

  it('a stale version surfaces VERSION_CONFLICT as an AppError', async () => {
    const Wrapper = await setup();
    const { result } = renderHook(() => useUpdateCompanySettings(), { wrapper: Wrapper });
    const current = await adapter.services.settings.getCompany();
    await act(async () => {
      await result.current
        .mutateAsync({ ...current, version: current.version + 5 })
        .catch(() => undefined);
    });
    await waitFor(() => {
      expect(result.current.error?.code).toBe('VERSION_CONFLICT');
    });
  });
});

describe('employee lookups follow department and designation changes', () => {
  it('a new department and designation show up in the employee form lookups', async () => {
    const Wrapper = await setup();
    const { result } = renderHook(
      () => ({
        lookups: useEmployeeLookups(),
        department: useCreateDepartment(),
        designation: useCreateDesignation(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.lookups.data).toBeDefined();
    });
    await act(async () => {
      await result.current.department.mutateAsync({
        code: 'OPS',
        name: 'Operations',
        description: null,
        parentId: null,
        headEmployeeId: null,
      });
      await result.current.designation.mutateAsync({
        code: 'OPSL',
        title: 'Operations Lead',
        level: 5,
        parentId: null,
      });
    });
    await waitFor(() => {
      expect(result.current.lookups.data?.departments.map((d) => d.name)).toContain('Operations');
      expect(result.current.lookups.data?.designations.map((d) => d.title)).toContain(
        'Operations Lead',
      );
    });
  });
});
