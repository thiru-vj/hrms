import { FIXTURE_IDS, createTestMockAdapter } from '@hrms/adapter-mock/testing';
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
import { useMyProfile, useUpdateProfile } from '../me';
import { useCreateEmployee, useEmployee, useEmployees } from '.';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

/** Providers around the mock adapter, already signed in as `persona` (a restored session). */
async function wrapperAs(persona: PersonaKey) {
  const storage = createMemoryStorage();
  adapter = await createTestMockAdapter({ storage });
  await adapter.services.auth.loginAsPersona(persona);
  queryClient = createQueryClient({ config: { defaultOptions: { queries: { retry: false } } } });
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

describe('employee hooks', () => {
  it('useEmployees returns the manager’s team only', async () => {
    const wrapper = await wrapperAs('manager');
    const { result } = renderHook(() => useEmployees({ size: 50 }), { wrapper });
    await waitFor(() => {
      expect(result.current.data).toBeDefined();
    });
    expect(result.current.data?.page.totalElements).toBe(4);
  });

  it('useEmployee surfaces not_found outside the scope', async () => {
    const wrapper = await wrapperAs('manager');
    const { result } = renderHook(() => useEmployee(FIXTURE_IDS.employees.morganHale), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.error?.kind).toBe('not_found');
    });
  });

  it('creating an employee refreshes the list', async () => {
    const wrapper = await wrapperAs('admin');
    const { result } = renderHook(
      () => ({ list: useEmployees({ size: 50 }), create: useCreateEmployee() }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.list.data?.page.totalElements).toBe(7);
    });
    await act(async () => {
      await result.current.create.mutateAsync({
        firstName: 'Avery',
        lastName: 'Quinn',
        workEmail: 'avery.quinn@lumenworks.demo',
        personalEmail: null,
        phone: null,
        dateOfBirth: null,
        gender: null,
        address: null,
        emergencyContact: null,
        departmentId: null,
        designationId: null,
        reportingManagerId: null,
        employmentType: 'FULL_TIME',
        dateOfJoining: '2026-12-01',
        timeZone: null,
        workScheduleId: null,
        roles: ['STAFF'],
      });
    });
    await waitFor(() => {
      expect(result.current.list.data?.page.totalElements).toBe(8);
    });
  });
});

describe('profile hooks', () => {
  it('useUpdateProfile refreshes useMyProfile', async () => {
    const wrapper = await wrapperAs('staff');
    const { result } = renderHook(() => ({ profile: useMyProfile(), update: useUpdateProfile() }), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.profile.data).toBeDefined();
    });
    const version = result.current.profile.data?.version ?? 0;
    await act(async () => {
      await result.current.update.mutateAsync({
        phone: '+91 98765 43210',
        personalEmail: null,
        address: null,
        emergencyContact: null,
        version,
      });
    });
    await waitFor(() => {
      expect(result.current.profile.data?.phone).toBe('+91 98765 43210');
    });
  });
});
