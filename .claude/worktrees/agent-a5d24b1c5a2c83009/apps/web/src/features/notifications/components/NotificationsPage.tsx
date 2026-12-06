'use client';

import {
  useMarkAllNotificationsRead,
  useNotificationFeed,
  useUnreadNotificationCount,
} from '@hrms/app-core';
import type { Notification } from '@hrms/domain';
import {
  Button,
  IconButton,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
  toast,
} from '@hrms/ui-web';
import { BellOff, Check, CheckCheck, PartyPopper } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/shared/components';
import { enumFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import { useNow } from '../hooks/useNow';
import { useOpenNotification } from '../hooks/useOpenNotification';
import { useViewerTimeZone } from '../hooks/useViewerTimeZone';
import { NotificationContent } from './NotificationContent';

/** Notifications per "Load more". */
export const NOTIFICATIONS_PAGE_SIZE = 20;

const SHOW_OPTIONS = ['all', 'unread'] as const;

const LIST_CONFIG = {
  filters: { show: enumFilter(SHOW_OPTIONS, 'all') },
} satisfies ListQueryConfig;

/** `/notifications`: the signed-in user's inbox with an All / Unread switch. */
export function NotificationsPage() {
  const { filters, setFilter } = useListQueryState(LIST_CONFIG);
  const unreadOnly = filters.show === 'unread';
  const feed = useNotificationFeed({ unreadOnly, limit: NOTIFICATIONS_PAGE_SIZE });
  const unread = useUnreadNotificationCount();
  const markAll = useMarkAllNotificationsRead();
  const unreadCount = unread.data ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={
          unread.data === undefined
            ? 'Updates about your requests, approvals and the company.'
            : unreadCount === 0
              ? 'You have no unread notifications.'
              : `You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.`
        }
        actions={
          <Button
            variant="outline"
            disabled={unreadCount === 0 || markAll.isPending}
            aria-busy={markAll.isPending || undefined}
            onClick={() => {
              markAll.mutate(undefined, {
                onSuccess: () => {
                  toast.success('All notifications marked as read');
                },
                onError: () => {
                  toast.error('Could not mark the notifications as read.');
                },
              });
            }}
          >
            {markAll.isPending ? <Spinner size="sm" label="Saving" /> : <CheckCheck aria-hidden />}
            Mark all as read
          </Button>
        }
      />

      <div role="group" aria-label="Show" className="bg-elevated inline-flex rounded-md p-1">
        {SHOW_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={filters.show === option}
            onClick={() => {
              setFilter('show', option);
            }}
            className={cn(
              'focus-visible:ring-ring rounded-sm px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-2',
              filters.show === option
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option === 'all' ? 'All' : `Unread${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
          </button>
        ))}
      </div>

      <NotificationList feed={feed} unreadOnly={unreadOnly} />
    </div>
  );
}

function NotificationList({
  feed,
  unreadOnly,
}: {
  feed: ReturnType<typeof useNotificationFeed>;
  unreadOnly: boolean;
}) {
  const { open, markRead } = useOpenNotification();
  const now = useNow();
  const timeZone = useViewerTimeZone();
  const items = feed.items;

  if (items === undefined) {
    if (feed.error) {
      return <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />;
    }
    return <LoadingState label="Loading notifications" lines={5} />;
  }

  if (items.length === 0) {
    return unreadOnly ? (
      <EmptyState
        icon={PartyPopper}
        title="You're all caught up"
        description="There are no unread notifications."
        bordered
      />
    ) : (
      <EmptyState
        icon={BellOff}
        title="No notifications yet"
        description="Updates about your leave, attendance and approvals will show up here."
        bordered
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul
        aria-label="Notifications"
        className="border-border bg-surface divide-border divide-y overflow-hidden rounded-lg border"
      >
        {items.map((notification) => (
          <NotificationRow
            key={notification.id}
            notification={notification}
            now={now}
            timeZone={timeZone}
            onOpen={open}
            onMarkRead={markRead}
          />
        ))}
      </ul>
      {feed.error ? (
        <ErrorState size="sm" error={feed.error} onRetry={() => void feed.fetchNextPage()} />
      ) : null}
      {feed.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            disabled={feed.isFetchingNextPage}
            aria-busy={feed.isFetchingNextPage || undefined}
            onClick={() => void feed.fetchNextPage()}
          >
            {feed.isFetchingNextPage ? <Spinner size="sm" label="Loading" /> : null}
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function NotificationRow({
  notification,
  now,
  timeZone,
  onOpen,
  onMarkRead,
}: {
  notification: Notification;
  now: Date;
  timeZone: string;
  onOpen: (notification: Notification) => void;
  onMarkRead: (notification: Notification) => void;
}) {
  const unread = notification.readAt === null;
  return (
    <li className={cn('flex items-start gap-2 px-2 py-1', unread && 'bg-primary-soft/40')}>
      <button
        type="button"
        onClick={() => {
          onOpen(notification);
        }}
        className="hover:bg-elevated focus-visible:ring-ring min-w-0 flex-1 rounded-md px-2 py-2 text-left outline-none focus-visible:ring-2"
      >
        <NotificationContent notification={notification} now={now} timeZone={timeZone} />
      </button>
      {unread ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <IconButton
              size="sm"
              aria-label={`Mark "${notification.title}" as read`}
              className="mt-2"
              onClick={() => {
                onMarkRead(notification);
              }}
            >
              <Check aria-hidden />
            </IconButton>
          </TooltipTrigger>
          <TooltipContent>Mark as read</TooltipContent>
        </Tooltip>
      ) : null}
    </li>
  );
}
