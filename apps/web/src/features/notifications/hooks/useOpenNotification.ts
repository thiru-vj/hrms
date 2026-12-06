'use client';

import { useMarkNotificationRead } from '@hrms/app-core';
import type { Notification } from '@hrms/domain';
import { toast } from '@hrms/ui-web';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { notificationHref } from '../lib/notification-meta';

/**
 * Opening a notification marks it read (if unread) and navigates to its link. Navigation
 * does not wait for the mark-read call; a failure only shows a toast.
 */
export function useOpenNotification(): {
  open: (notification: Notification) => void;
  markRead: (notification: Notification) => void;
} {
  const router = useRouter();
  const { mutate } = useMarkNotificationRead();

  const markRead = useCallback(
    (notification: Notification) => {
      if (notification.readAt !== null) return;
      mutate(notification.id, {
        onError: () => {
          toast.error('Could not mark the notification as read.');
        },
      });
    },
    [mutate],
  );

  const open = useCallback(
    (notification: Notification) => {
      markRead(notification);
      const href = notificationHref(notification);
      if (href) router.push(href);
    },
    [markRead, router],
  );

  return { open, markRead };
}
