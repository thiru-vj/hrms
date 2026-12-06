import type { Notification, NotificationId } from '@hrms/domain';
import type { CursorQuery } from '../common/list-query';
import type { CursorPage } from '../common/page';

export interface NotificationListQuery extends CursorQuery {
  unreadOnly?: boolean;
}

/** The caller's notifications (`/me/notifications`), newest first. */
export interface NotificationService {
  list(query: NotificationListQuery): Promise<CursorPage<Notification>>;
  /** Polled by the topbar bell. */
  unreadCount(): Promise<number>;
  markRead(id: NotificationId): Promise<void>;
  markAllRead(): Promise<void>;
}
