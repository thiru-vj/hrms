import {
  FIXTURE_LEAVE_IDS,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import type { LeaveApplicationInput } from '@hrms/data-access';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../../query/query-client';
import { ServicesGate, ServicesProvider } from '../../services';
import { useApprovalQueue, usePendingApprovalCount } from '../approvals';
import { useApplyLeave, useApproveLeave, useCancelLeave } from './mutations';
import { useLeavePreview, useMyLeaveBalances, useMyLeaveRequests } from './queries';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function setup(persona: 'staff' | 'manager' | 'admin') {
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

const INPUT: LeaveApplicationInput = {
  leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
  startDate: '2026-12-14',
  endDate: '2026-12-15',
  startSession: 'FULL',
  endSession: 'FULL',
  reason: 'Family visit.',
};

describe('leave hooks', () => {
  it('preview, apply and cancel refresh balances and requests', async () => {
    const wrapper = await setup('staff');
    const { result } = renderHook(
      () => ({
        balances: useMyLeaveBalances(),
        requests: useMyLeaveRequests({}),
        preview: useLeavePreview(INPUT),
        apply: useApplyLeave(),
        cancel: useCancelLeave(),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.preview.data?.days).toBe(2);
    });
    const casual = () => result.current.balances.data?.find((b) => b.leaveType.code === 'CASUAL');
    await waitFor(() => {
      expect(casual()?.available).toBe(12);
    });

    const applied = await act(() => result.current.apply.mutateAsync(INPUT));
    await waitFor(() => {
      expect(casual()?.available).toBe(10);
    });
    expect(result.current.requests.data?.items.map((r) => r.id)).toEqual([applied.id]);

    await act(() =>
      result.current.cancel.mutateAsync({
        id: applied.id,
        input: { reason: null, version: applied.version },
      }),
    );
    await waitFor(() => {
      expect(casual()?.available).toBe(12);
    });
    expect(result.current.requests.data?.items[0]?.status).toBe('CANCELLED');
  });

  it('approval hooks: the queue and count update after a decision', async () => {
    const wrapper = await setup('staff');
    await adapter.services.leave.apply(INPUT);
    await adapter.services.auth.loginAsPersona('manager');
    const { result } = renderHook(
      () => ({
        queue: useApprovalQueue({}),
        count: usePendingApprovalCount(),
        approve: useApproveLeave(),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.count.data).toBe(1);
    });
    const request = result.current.queue.data?.items[0];
    if (!request) throw new Error('queue is empty');
    await act(() =>
      result.current.approve.mutateAsync({
        id: request.id,
        input: { comment: null, version: request.version },
      }),
    );
    await waitFor(() => {
      expect(result.current.count.data).toBe(0);
    });
    expect(result.current.queue.data?.items).toEqual([]);
  });
});
