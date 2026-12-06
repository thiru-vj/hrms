import type { AuditEntityType, NotificationType } from '../enums/system';
import type { IsoInstant, NotificationId } from '../ids';

/** Deep-link target of a notification (ids only, doc 04 `notifications.payload`). */
export interface NotificationLink {
  entityType: AuditEntityType;
  entityId: string;
}

export interface Notification {
  id: NotificationId;
  type: NotificationType;
  title: string;
  body: string;
  link: NotificationLink | null;
  readAt: IsoInstant | null;
  createdAt: IsoInstant;
}
