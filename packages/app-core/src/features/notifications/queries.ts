import type { Notification } from '@hrms/domain';
import { useAppQuery } from '../../query/hooks';
import { useAppCursorQuery } from './cursor-query';
import type { AppCursorQueryResult } from './cursor-query';
import { notificationKeys } from './keys';

/** How often the bell polls `unreadCount` in demo mode (ms). */
export const NOTIFICATION_POLL_INTERVAL_MS = 30_000;

export interface NotificationFeedParams {
  unreadOnly?: boolean;
  /** Page size (default: the port's). */
  limit?: number;
  enabled?: boolean;
  /** Poll the first page too (e.g. the open bell dropdown). */
  refetchInterval?: number | false;
  /** E.g. `0` to refetch whenever the bell dropdown opens. */
  staleTime?: number;
}

/** The signed-in user's notifications, newest first; `fetchNextPage()` loads more. */
export function useNotificationFeed(
  params: NotificationFeedParams = {},
): AppCursorQueryResult<Notification> {
  const { enabled, refetchInterval, staleTime, ...query } = params;
  return useAppCursorQuery({
    queryKey: (mode) => notificationKeys.feed(mode, query),
    queryFn: (services, cursor) => services.notifications.list({ ...query, cursor }),
    ...(enabled !== undefined ? { enabled } : {}),
    ...(refetchInterval !== undefined ? { refetchInterval } : {}),
    ...(staleTime !== undefined ? { staleTime } : {}),
  });
}

/**
 * Unread count for the topbar badge. Polls every {@link NOTIFICATION_POLL_INTERVAL_MS}
 * (React Query pauses interval refetches while the tab is hidden and refetches on focus).
 */
export function useUnreadNotificationCount(
  options: { enabled?: boolean; refetchInterval?: number | false } = {},
) {
  return useAppQuery({
    queryKey: (mode) => notificationKeys.unreadCount(mode),
    queryFn: (services) => services.notifications.unreadCount(),
    refetchInterval: options.refetchInterval ?? NOTIFICATION_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    ...(options.enabled !== undefined ? { enabled: options.enabled } : {}),
  });
}
