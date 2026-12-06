import type { NotificationId, UserId } from '@hrms/domain';
import type { NotificationRow } from '@hrms/mock-data';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureDataset, createTestMockAdapter } from '../testing';
import type { TestMockAdapter } from '../testing';

const ALEX = 'usr-alex-morgan' as UserId;
const SAM = 'usr-sam-patel' as UserId;
const JORDAN = 'usr-jordan-lee' as UserId;

function row(id: string, recipient: UserId, createdAt: string, read = false): NotificationRow {
  return {
    id: id as NotificationId,
    recipientUserId: recipient,
    type: 'SYSTEM',
    title: `Title ${id}`,
    body: `Body ${id}`,
    link: id.endsWith('1') ? { entityType: 'LEAVE_REQUEST', entityId: 'lr-1' } : null,
    readAt: read ? '2026-12-01T00:00:00.000Z' : null,
    createdAt,
  };
}

const SEEDED: NotificationRow[] = [
  row('ntf-j1', JORDAN, '2026-12-01T10:00:00.000Z'),
  row('ntf-j2', JORDAN, '2026-12-03T10:00:00.000Z', true),
  row('ntf-j3', JORDAN, '2026-12-05T10:00:00.000Z'),
  row('ntf-s1', SAM, '2026-12-04T10:00:00.000Z'),
  row('ntf-a1', ALEX, '2026-12-02T10:00:00.000Z', true),
];

let adapter: TestMockAdapter;

async function setup(notifications: NotificationRow[] = SEEDED): Promise<TestMockAdapter> {
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset({ notifications }),
  });
  return adapter;
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a rejection');
}

afterEach(() => {
  adapter.dispose();
});

describe('notifications (mock)', () => {
  it('requires a session', async () => {
    const { services } = await setup();
    expect(await rejection(services.notifications.unreadCount())).toMatchObject({
      kind: 'unauthenticated',
    });
  });

  it.each([
    ['staff', ['ntf-j3', 'ntf-j2', 'ntf-j1'], 2],
    ['manager', ['ntf-s1'], 1],
    ['admin', ['ntf-a1'], 0],
  ] as const)(
    '%s sees only their own notifications, newest first',
    async (persona, ids, unread) => {
      const { services } = await setup();
      await services.auth.loginAsPersona(persona);
      const page = await services.notifications.list({});
      expect(page.items.map((n) => n.id)).toEqual(ids);
      expect(page.nextCursor).toBeNull();
      expect(page.items[0]).not.toHaveProperty('recipientUserId');
      expect(await services.notifications.unreadCount()).toBe(unread);
    },
  );

  it('filters unread only and pages with a cursor', async () => {
    const { services } = await setup();
    await services.auth.loginAsPersona('staff');
    const unread = await services.notifications.list({ unreadOnly: true });
    expect(unread.items.map((n) => n.id)).toEqual(['ntf-j3', 'ntf-j1']);

    const first = await services.notifications.list({ limit: 2 });
    expect(first.items.map((n) => n.id)).toEqual(['ntf-j3', 'ntf-j2']);
    expect(first.nextCursor).not.toBeNull();
    const second = await services.notifications.list({ limit: 2, cursor: first.nextCursor });
    expect(second.items.map((n) => n.id)).toEqual(['ntf-j1']);
    expect(second.nextCursor).toBeNull();
  });

  it('markRead marks one of mine and is idempotent', async () => {
    const { services, db } = await setup();
    await services.auth.loginAsPersona('staff');
    await services.notifications.markRead('ntf-j1' as NotificationId);
    expect(db.findById('notifications', 'ntf-j1')?.readAt).toBe('2026-12-07T04:30:00.000Z');
    expect(await services.notifications.unreadCount()).toBe(1);
    // Already-read rows keep their original readAt.
    await services.notifications.markRead('ntf-j2' as NotificationId);
    expect(db.findById('notifications', 'ntf-j2')?.readAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it("markRead on someone else's notification is not_found and changes nothing", async () => {
    const { services, db } = await setup();
    await services.auth.loginAsPersona('staff');
    expect(
      await rejection(services.notifications.markRead('ntf-s1' as NotificationId)),
    ).toMatchObject({ kind: 'not_found', code: 'NOT_FOUND' });
    expect(
      await rejection(services.notifications.markRead('ntf-missing' as NotificationId)),
    ).toMatchObject({ kind: 'not_found' });
    expect(db.findById('notifications', 'ntf-s1')?.readAt).toBeNull();
  });

  it('markAllRead clears only my unread items', async () => {
    const { services, db } = await setup();
    await services.auth.loginAsPersona('staff');
    await services.notifications.markAllRead();
    expect(await services.notifications.unreadCount()).toBe(0);
    expect(db.findById('notifications', 'ntf-j2')?.readAt).toBe('2026-12-01T00:00:00.000Z');
    expect(db.findById('notifications', 'ntf-s1')?.readAt).toBeNull();
    // No-op when nothing is unread.
    await services.notifications.markAllRead();
    expect(await services.notifications.unreadCount()).toBe(0);
  });

  it('shows what ctx.notify delivers (integration with other services)', async () => {
    const { services, ctx } = await setup([]);
    await services.auth.loginAsPersona('admin');
    ctx.transaction(() =>
      ctx.notify([JORDAN, JORDAN, null, SAM], {
        type: 'LEAVE_APPROVED',
        title: 'Leave approved',
        body: 'Your annual leave was approved.',
        link: { entityType: 'LEAVE_REQUEST', entityId: 'lr-42' },
      }),
    );
    await services.auth.loginAsPersona('staff');
    const page = await services.notifications.list({});
    expect(page.items).toEqual([
      expect.objectContaining({
        type: 'LEAVE_APPROVED',
        title: 'Leave approved',
        link: { entityType: 'LEAVE_REQUEST', entityId: 'lr-42' },
        readAt: null,
      }),
    ]);
    expect(await services.notifications.unreadCount()).toBe(1);
  });
});
