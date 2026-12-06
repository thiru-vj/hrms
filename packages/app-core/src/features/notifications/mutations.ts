import type { NotificationId } from '@hrms/domain';
import { useAppMutation } from '../../query/hooks';
import type { NoResult } from '../../query/hooks';
import { notificationKeys } from './keys';

/** Mark one notification read; refreshes the feed and the badge. */
export function useMarkNotificationRead() {
  return useAppMutation({
    mutationFn: (services, id: NotificationId) => services.notifications.markRead(id),
    invalidate: ({ mode }) => [notificationKeys.all(mode)],
  });
}

/** Mark every notification read; refreshes the feed and the badge. */
export function useMarkAllNotificationsRead() {
  return useAppMutation<NoResult>({
    mutationFn: (services) => services.notifications.markAllRead(),
    invalidate: ({ mode }) => [notificationKeys.all(mode)],
  });
}
