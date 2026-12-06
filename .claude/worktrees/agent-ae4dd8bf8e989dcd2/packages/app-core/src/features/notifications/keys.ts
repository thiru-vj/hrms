import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('notifications');

/** Query keys for `notifications` (all prefixed with the mode). Extend here in B25. */
export const notificationKeys = {
  ...base,
  unreadCount: (mode: DataMode) => base.scoped(mode, 'unread-count'),
};
