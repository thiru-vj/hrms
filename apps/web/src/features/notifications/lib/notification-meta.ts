import type { BadgeTone } from '@hrms/ui-web';
import type { Notification, NotificationType } from '@hrms/domain';
import {
  BellRing,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  ClipboardCheck,
  ClipboardPen,
  ClipboardX,
  ClockAlert,
  KeyRound,
  PartyPopper,
  UserPlus,
  UserRoundPen,
  type LucideIcon,
} from 'lucide-react';
import type { Route } from 'next';
import { routes } from '@/lib/routes';

export interface NotificationTypeMeta {
  icon: LucideIcon;
  /** Colors the icon chip (token pairs, see Badge tones). */
  tone: Exclude<BadgeTone, 'muted'>;
  /** Short category label (screen readers, filters). */
  label: string;
}

export const NOTIFICATION_TYPE_META: Readonly<Record<NotificationType, NotificationTypeMeta>> = {
  LEAVE_SUBMITTED: { icon: CalendarClock, tone: 'primary', label: 'Leave submitted' },
  LEAVE_APPROVAL_REQUIRED: { icon: CalendarClock, tone: 'warning', label: 'Approval needed' },
  LEAVE_STEP_APPROVED: { icon: CalendarCheck, tone: 'primary', label: 'Leave step approved' },
  LEAVE_APPROVED: { icon: CalendarCheck, tone: 'success', label: 'Leave approved' },
  LEAVE_REJECTED: { icon: CalendarX, tone: 'danger', label: 'Leave rejected' },
  LEAVE_CANCELLED: { icon: CalendarX, tone: 'neutral', label: 'Leave cancelled' },
  CORRECTION_SUBMITTED: { icon: ClipboardPen, tone: 'warning', label: 'Correction submitted' },
  CORRECTION_APPROVED: { icon: ClipboardCheck, tone: 'success', label: 'Correction approved' },
  CORRECTION_REJECTED: { icon: ClipboardX, tone: 'danger', label: 'Correction rejected' },
  MISSING_CHECKOUT: { icon: ClockAlert, tone: 'warning', label: 'Missing check-out' },
  HOLIDAY_ANNOUNCED: { icon: PartyPopper, tone: 'primary', label: 'Holiday' },
  EMPLOYEE_ONBOARDED: { icon: UserPlus, tone: 'success', label: 'New joiner' },
  PROFILE_UPDATED: { icon: UserRoundPen, tone: 'neutral', label: 'Profile updated' },
  PASSWORD_CHANGED: { icon: KeyRound, tone: 'neutral', label: 'Password changed' },
  SYSTEM: { icon: BellRing, tone: 'neutral', label: 'System' },
};

/** Icon chip classes per tone (soft background + strong foreground, both themes). */
export const TONE_CHIP_CLASSES: Readonly<Record<NotificationTypeMeta['tone'], string>> = {
  neutral: 'bg-elevated text-foreground',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-secondary-soft text-secondary-strong',
  warning: 'bg-tertiary-soft text-tertiary-strong',
  danger: 'bg-destructive-soft text-destructive-strong',
};

/** Types whose recipient has to act in the approvals inbox. */
const APPROVAL_TYPES: ReadonlySet<NotificationType> = new Set([
  'LEAVE_APPROVAL_REQUIRED',
  'CORRECTION_SUBMITTED',
]);

/**
 * Where a notification leads: its `link` (entity type + id) resolved to a page for the
 * recipient. `null` when there is nothing to open.
 */
export function notificationHref(notification: Pick<Notification, 'type' | 'link'>): Route | null {
  const { type, link } = notification;
  if (APPROVAL_TYPES.has(type)) return routes.approvals;
  if (!link) return null;
  switch (link.entityType) {
    case 'LEAVE_REQUEST':
    case 'LEAVE_BALANCE':
      return type === 'LEAVE_CANCELLED' ? routes.leave.calendar : routes.leave.mine;
    case 'CORRECTION_REQUEST':
      return routes.attendance.corrections;
    case 'ATTENDANCE_RECORD':
      return routes.attendance.mine;
    case 'HOLIDAY':
      return routes.holidays;
    case 'EMPLOYEE':
      return type === 'PROFILE_UPDATED' || type === 'PASSWORD_CHANGED'
        ? routes.profile
        : routes.employees.detail(link.entityId);
    case 'DEPARTMENT':
      return routes.departments.detail(link.entityId);
    case 'DESIGNATION':
      return routes.designations;
    case 'WORK_SCHEDULE':
      return routes.settings.schedules;
    case 'LEAVE_TYPE':
      return routes.settings.leaveTypes;
    case 'LEAVE_POLICY':
      return routes.settings.leavePolicies;
    case 'USER':
    case 'SESSION':
      return routes.profile;
    case 'SETTINGS':
    case 'ORGANIZATION':
      return routes.settings.company;
    case 'REPORT':
      return routes.reports.detail(link.entityId);
  }
}

/** Badge text: `99+` above 99. */
export function formatUnreadCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}
