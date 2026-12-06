import type { Notification } from '@hrms/domain';
import { cn } from '@hrms/ui-web';
import { formatDateTime, formatRelative } from '@hrms/shared-utils';
import { NOTIFICATION_TYPE_META, TONE_CHIP_CLASSES } from '../lib/notification-meta';

export interface NotificationContentProps {
  notification: Notification;
  now: Date;
  timeZone: string;
  /** Clamp the body to one line (dropdown). Default two lines. */
  compact?: boolean;
}

/** Icon chip, title, body and time of one notification (no interactive elements). */
export function NotificationContent({
  notification,
  now,
  timeZone,
  compact = false,
}: NotificationContentProps) {
  const meta = NOTIFICATION_TYPE_META[notification.type];
  const Icon = meta.icon;
  const unread = notification.readAt === null;
  return (
    <span className="flex w-full min-w-0 items-start gap-3">
      <span
        aria-hidden
        className={cn(
          'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full [&>svg]:size-4',
          TONE_CHIP_CLASSES[meta.tone],
        )}
      >
        <Icon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start gap-2">
          <span
            className={cn(
              'text-foreground min-w-0 flex-1 text-sm',
              unread ? 'font-semibold' : 'font-medium',
            )}
          >
            {notification.title}
          </span>
          {unread ? (
            <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full">
              <span className="sr-only">Unread</span>
            </span>
          ) : null}
        </span>
        <span
          className={cn('text-muted-foreground text-sm', compact ? 'line-clamp-1' : 'line-clamp-2')}
        >
          {notification.body}
        </span>
        <time
          dateTime={notification.createdAt}
          title={formatDateTime(notification.createdAt, { timeZone })}
          className="text-muted-foreground text-xs"
        >
          {formatRelative(notification.createdAt, { now })}
        </time>
      </span>
    </span>
  );
}
