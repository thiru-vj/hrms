import type { NotificationId, NotificationLink, NotificationType, UserId } from '@hrms/domain';
import type { NotificationRow } from '@hrms/mock-data';
import type { MockContext } from '../context';

export interface NotificationMessage {
  type: NotificationType;
  title: string;
  body: string;
  /** Deep-link target (doc 04 `notifications.payload`); ids only. */
  link?: NotificationLink | null;
}

/**
 * Deliver one in-app notification to each recipient (duplicates and `null`s ignored).
 * Returns the inserted rows. Call it inside the transaction of the change it announces.
 */
export function notify(
  ctx: MockContext,
  recipientUserIds: readonly (UserId | null | undefined)[],
  message: NotificationMessage,
): NotificationRow[] {
  const recipients = [...new Set(recipientUserIds.filter((id): id is UserId => id != null))];
  const createdAt = ctx.clock.nowIso();
  return recipients.map((recipientUserId) =>
    ctx.db.insert('notifications', {
      id: ctx.ids.next('ntf') as NotificationId,
      recipientUserId,
      type: message.type,
      title: message.title,
      body: message.body,
      link: message.link ?? null,
      readAt: null,
      createdAt,
    }),
  );
}
