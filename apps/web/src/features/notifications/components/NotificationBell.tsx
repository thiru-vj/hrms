'use client';

import {
  useMarkAllNotificationsRead,
  useNotificationFeed,
  useUnreadNotificationCount,
} from '@hrms/app-core';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Skeleton,
  cn,
  toast,
} from '@hrms/ui-web';
import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { routes } from '@/lib/routes';
import { useNow } from '../hooks/useNow';
import { useOpenNotification } from '../hooks/useOpenNotification';
import { useViewerTimeZone } from '../hooks/useViewerTimeZone';
import { formatUnreadCount } from '../lib/notification-meta';
import { NotificationContent } from './NotificationContent';

/** Items shown in the dropdown preview. */
export const BELL_PREVIEW_SIZE = 5;

export interface NotificationBellProps {
  className?: string;
}

/**
 * Topbar bell: unread badge (polled every ~30 s, paused while the tab is hidden) and a
 * dropdown with the latest notifications, "Mark all as read" and a link to the full list.
 */
export function NotificationBell({ className }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const unread = useUnreadNotificationCount();
  const count = unread.data ?? 0;
  const label = count > 0 ? `Notifications, ${count} unread` : 'Notifications';

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <IconButton aria-label={label} className={cn('relative', className)}>
          <Bell aria-hidden />
          {count > 0 ? (
            <span
              aria-hidden
              data-testid="notification-badge"
              className="bg-destructive text-destructive-foreground ring-surface absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold ring-2"
            >
              {formatUnreadCount(count)}
            </span>
          ) : null}
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1rem))] p-0">
        {open ? <BellPanel unreadCount={count} /> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BellPanel({ unreadCount }: { unreadCount: number }) {
  const feed = useNotificationFeed({ limit: BELL_PREVIEW_SIZE, staleTime: 0 });
  const markAll = useMarkAllNotificationsRead();
  const { open } = useOpenNotification();
  const now = useNow();
  const timeZone = useViewerTimeZone();
  const items = feed.data?.pages[0]?.items;

  return (
    <>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <DropdownMenuLabel className="p-0 text-sm font-semibold">Notifications</DropdownMenuLabel>
        {/* A menu item (not a plain button) so it is reachable with the arrow keys. */}
        <DropdownMenuItem
          disabled={unreadCount === 0 || markAll.isPending}
          className="text-primary h-8 px-2 text-xs font-medium"
          onSelect={(event) => {
            event.preventDefault(); // keep the menu open
            markAll.mutate(undefined, {
              onError: () => {
                toast.error('Could not mark the notifications as read.');
              },
            });
          }}
        >
          <CheckCheck aria-hidden />
          Mark all as read
        </DropdownMenuItem>
      </div>
      <DropdownMenuSeparator className="m-0" />
      <div className="max-h-96 overflow-y-auto p-1">
        {items === undefined ? (
          feed.error ? (
            <p role="alert" className="text-muted-foreground px-3 py-6 text-center text-sm">
              Notifications could not be loaded.
            </p>
          ) : (
            <div role="status" aria-busy="true" className="space-y-3 p-3">
              <span className="sr-only">Loading notifications</span>
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          )
        ) : items.length === 0 ? (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            You&apos;re all caught up.
          </p>
        ) : (
          items.map((notification) => (
            <DropdownMenuItem
              key={notification.id}
              className="items-start px-2 py-2"
              onSelect={() => {
                open(notification);
              }}
            >
              <NotificationContent
                notification={notification}
                now={now}
                timeZone={timeZone}
                compact
              />
            </DropdownMenuItem>
          ))
        )}
      </div>
      <DropdownMenuSeparator className="m-0" />
      <DropdownMenuItem asChild className="justify-center py-2.5 text-sm font-medium">
        <Link href={routes.notifications}>View all notifications</Link>
      </DropdownMenuItem>
    </>
  );
}
