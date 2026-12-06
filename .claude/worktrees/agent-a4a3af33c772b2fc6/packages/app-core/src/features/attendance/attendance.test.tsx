import { createAttendanceFixture, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../../query/query-client';
import { ServicesGate, ServicesProvider } from '../../services';
import { useApproveCorrection, useCorrections } from '../corrections';
import { useCheckIn, useCheckOut } from './mutations';
import { useMyMonthSummary, useTodayAttendance } from './queries';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function wrapper(persona: 'staff' | 'manager') {
  adapter = await createTestMockAdapter({ seed: () => createAttendanceFixture() });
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

describe('attendance hooks', () => {
  it('check-in then check-out refresh today and the month summary without a reload', async () => {
    const Wrapper = await wrapper('staff');
    const { result } = renderHook(
      () => ({
        today: useTodayAttendance(),
        summary: useMyMonthSummary('2026-12'),
        checkIn: useCheckIn(),
        checkOut: useCheckOut(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.today.data?.canCheckIn).toBe(true);
    });
    await waitFor(() => {
      expect(result.current.summary.data?.present).toBe(3);
    });

    await act(() => result.current.checkIn.mutateAsync(undefined));
    await waitFor(() => {
      expect(result.current.today.data?.canCheckOut).toBe(true);
    });
    expect(result.current.summary.data?.present).toBe(4);

    adapter.clock.set('2026-12-07T13:00:00.000Z');
    await act(() => result.current.checkOut.mutateAsync(undefined));
    await waitFor(() => {
      expect(result.current.today.data?.record?.workedMinutes).toBe(510);
    });
    expect(result.current.summary.data?.totalWorkedMinutes).toBeGreaterThan(510);
  });

  it('approving a correction removes it from the pending review queue', async () => {
    const Wrapper = await wrapper('manager');
    const { result } = renderHook(
      () => ({
        queue: useCorrections({ scope: 'review', status: 'PENDING' }),
        approve: useApproveCorrection(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.queue.data?.items).toHaveLength(1);
    });
    const request = result.current.queue.data?.items[0];
    if (!request) throw new Error('no request');
    await act(() =>
      result.current.approve.mutateAsync({
        id: request.id,
        input: { comment: null, version: request.version },
      }),
    );
    await waitFor(() => {
      expect(result.current.queue.data?.items).toHaveLength(0);
    });
  });
});
