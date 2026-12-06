import type { NotificationService } from '@hrms/data-access';
import type { Notification, NotificationId } from '@hrms/domain';
import type { NotificationRow } from '@hrms/mock-data';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { cursorPaginate } from '../engine/query';

/** Newest first; rows created at the same instant keep "last inserted first". */
export function newestFirst<T>(rows: readonly T[], at: (row: T) => string): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const x = at(a.row);
      const y = at(b.row);
      if (x !== y) return x < y ? 1 : -1;
      return b.index - a.index;
    })
    .map(({ row }) => row);
}

function toNotification(row: NotificationRow): Notification {
  const { recipientUserId: _recipient, ...notification } = row;
  return { ...notification, link: row.link ? { ...row.link } : null };
}

/**
 * `notifications` in demo mode (B25): the signed-in user's own inbox only. Another user's
 * notification is `not_found`, never `forbidden`. Marking read is bookkeeping, not an
 * audited business change.
 */
export function createNotificationService(ctx: MockContext): NotificationService {
  const mine = (): NotificationRow[] => {
    const actor = ctx.requireActor();
    return ctx.db.query('notifications', (n) => n.recipientUserId === actor.user.id);
  };

  return {
    list(query) {
      const rows = mine().filter((n) => !query.unreadOnly || n.readAt === null);
      const page = cursorPaginate(
        newestFirst(rows, (n) => n.createdAt),
        query,
      );
      return Promise.resolve({
        items: page.items.map(toNotification),
        nextCursor: page.nextCursor,
      });
    },

    unreadCount() {
      return Promise.resolve(mine().filter((n) => n.readAt === null).length);
    },

    markRead(id: NotificationId) {
      const actor = ctx.requireActor();
      const row = ctx.db.findById('notifications', id);
      if (row?.recipientUserId !== actor.user.id) {
        throw mockErrors.notFound({ entity: 'notification', id });
      }
      if (row.readAt === null) {
        ctx.db.update('notifications', id, { readAt: ctx.clock.nowIso() });
      }
      return Promise.resolve();
    },

    markAllRead() {
      const unread = mine().filter((n) => n.readAt === null);
      if (unread.length > 0) {
        const readAt = ctx.clock.nowIso();
        ctx.transaction(() => {
          for (const n of unread) ctx.db.update('notifications', n.id, { readAt });
        });
      }
      return Promise.resolve();
    },
  };
}
