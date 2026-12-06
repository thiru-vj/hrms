import type { NotificationListQuery } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('notifications');

/** Query keys for `notifications` (all prefixed with the mode). */
export const notificationKeys = {
  ...base,
  /** Cursor-paged inbox (infinite query); `params` without `cursor`. */
  feed: (mode: DataMode, params: Omit<NotificationListQuery, 'cursor'>) =>
    base.scoped(mode, 'feed', params),
  unreadCount: (mode: DataMode) => base.scoped(mode, 'unread-count'),
};
