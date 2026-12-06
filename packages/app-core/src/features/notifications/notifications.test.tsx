import { createFixtureDataset, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import type { AuditLog, AuditLogId, NotificationId, UserId } from '@hrms/domain';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '../../query/query-client';
import { ServicesGate, ServicesProvider } from '../../services';
import { useAuditLogs } from '../audit';
import { useMarkAllNotificationsRead, useMarkNotificationRead } from './mutations';
import { useNotificationFeed, useUnreadNotificationCount } from './queries';

const JORDAN = 'usr-jordan-lee' as UserId;

const SETTINGS_LOG: AuditLog = {
  id: 'aud-1' as AuditLogId,
  occurredAt: '2026-12-01T10:00:00.000Z',
  actor: null,
  actorType: 'SYSTEM',
  channel: 'SYSTEM',
  clientId: null,
  action: 'SETTINGS_UPDATED',
  entityType: 'SETTINGS',
  entityId: 'settings',
  entityLabel: null,
  changes: [],
  override: false,
  correlationId: null,
  ipAddress: null,
  userAgent: null,
};

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function setup(): Promise<(props: { children: ReactNode }) => ReactNode> {
  adapter = await createTestMockAdapter({
    seed: () =>
      createFixtureDataset({
        notifications: ['1', '2', '3'].map((n) => ({
          id: `ntf-${n}` as NotificationId,
          recipientUserId: JORDAN,
          type: 'SYSTEM' as const,
          title: `Note ${n}`,
          body: 'Body',
          link: null,
          readAt: null,
          createdAt: `2026-12-0${n}T10:00:00.000Z`,
        })),
        auditLogs: [SETTINGS_LOG],
      }),
  });
  queryClient = createQueryClient({ config: { defaultOptions: { queries: { retry: false } } } });
  const storage = createMemoryStorage();
  return function Wrapper({ children }) {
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

describe('notification hooks', () => {
  it('pages the feed and updates the badge after mark read / mark all read', async () => {
    const wrapper = await setup();
    await adapter.services.auth.loginAsPersona('staff');
    const { result } = renderHook(
      () => ({
        feed: useNotificationFeed({ limit: 2 }),
        count: useUnreadNotificationCount(),
        markRead: useMarkNotificationRead(),
        markAll: useMarkAllNotificationsRead(),
      }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.feed.items?.map((n) => n.id)).toEqual(['ntf-3', 'ntf-2']);
    });
    expect(result.current.feed.hasNextPage).toBe(true);
    await act(() => result.current.feed.fetchNextPage());
    await waitFor(() => {
      expect(result.current.feed.items).toHaveLength(3);
    });
    expect(result.current.feed.hasNextPage).toBe(false);
    expect(result.current.count.data).toBe(3);

    await act(() => result.current.markRead.mutateAsync('ntf-2' as NotificationId));
    await waitFor(() => {
      expect(result.current.count.data).toBe(2);
    });
    expect(result.current.feed.items?.find((n) => n.id === 'ntf-2')?.readAt).not.toBeNull();

    await act(() => result.current.markAll.mutateAsync());
    await waitFor(() => {
      expect(result.current.count.data).toBe(0);
    });
  });

  it('surfaces the audit denial for Staff as an AppError', async () => {
    const wrapper = await setup();
    await adapter.services.auth.loginAsPersona('staff');
    const { result } = renderHook(() => useAuditLogs({}), { wrapper });
    await waitFor(() => {
      expect(result.current.error).toMatchObject({ kind: 'forbidden' });
    });
  });

  it('loads the audit trail for Admin', async () => {
    const wrapper = await setup();
    await adapter.services.auth.loginAsPersona('admin');
    const { result } = renderHook(() => useAuditLogs({ entityType: 'SETTINGS' }), { wrapper });
    await waitFor(() => {
      expect(result.current.items?.map((a) => a.id)).toEqual(['aud-1']);
    });
  });
});
