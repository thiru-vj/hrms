import { createReportsFixture, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../../query/query-client';
import { ServicesGate, ServicesProvider } from '../../services';
import { useAuditLogs } from '../audit';
import { useExportReport } from './mutations';
import { useReport, useReportSummary } from './queries';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function setup(persona: 'staff' | 'manager' | 'admin') {
  adapter = await createTestMockAdapter({ seed: () => createReportsFixture() });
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

const WEEK = { from: '2026-12-01', to: '2026-12-04' };

describe('report hooks', () => {
  it('useReport pages the team report; useReportSummary totals every row', async () => {
    const wrapper = await setup('manager');
    const { result } = renderHook(
      () => ({
        page: useReport('attendance', WEEK, { page: 0, size: 5 }),
        summary: useReportSummary('attendance', WEEK),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.page.data?.page.totalElements).toBe(16);
    });
    expect(result.current.page.data?.items).toHaveLength(5);
    await waitFor(() => {
      expect(result.current.summary.data?.totalRows).toBe(16);
    });
  });

  it('waits while filters are null, and surfaces forbidden for staff', async () => {
    const wrapper = await setup('staff');
    const { result } = renderHook(
      () => ({ idle: useReport('employees', null), denied: useReport('employees', {}) }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.denied.error?.kind).toBe('forbidden');
    });
    expect(result.current.idle.fetchStatus).toBe('idle');
  });

  it('useExportReport returns the CSV and refreshes the audit trail', async () => {
    const wrapper = await setup('admin');
    const { result } = renderHook(
      () => ({ exportReport: useExportReport(), audit: useAuditLogs() }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.audit.items).toBeDefined();
    });
    expect(result.current.audit.items?.some((a) => a.action === 'REPORT_EXPORTED')).toBe(false);
    let filename = '';
    await act(async () => {
      filename = (
        await result.current.exportReport.mutateAsync({
          type: 'leave-utilization',
          filters: { year: 2026 },
        })
      ).filename;
    });
    expect(filename).toBe('leave-utilization_2026.csv');
    await waitFor(() => {
      expect(result.current.audit.items?.[0]?.action).toBe('REPORT_EXPORTED');
    });
  });
});
