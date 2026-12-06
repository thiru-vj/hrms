import type { NotificationService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `notifications` in demo mode. Implemented in B25.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createNotificationService(_ctx: MockContext): NotificationService {
  const todo = notImplemented('notifications');
  return {
    list: todo('list'),
    unreadCount: todo('unreadCount'),
    markRead: todo('markRead'),
    markAllRead: todo('markAllRead'),
  };
}
