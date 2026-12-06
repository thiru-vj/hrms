import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  type AuditAction,
  type AuditEntityType,
  type Channel,
} from '@hrms/domain';
import type { BadgeTone } from '@hrms/ui-web';

/** `LEAVE_STEP_APPROVED` → `Leave step approved`. */
export function humanizeEnum(value: string): string {
  const words = value.toLowerCase().split('_').filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const ENTITY_LABEL_OVERRIDES: Partial<Record<AuditEntityType, string>> = {
  USER: 'User account',
  WORK_SCHEDULE: 'Work schedule',
  ATTENDANCE_RECORD: 'Attendance record',
  CORRECTION_REQUEST: 'Attendance correction',
};

export function entityTypeLabel(type: AuditEntityType): string {
  return ENTITY_LABEL_OVERRIDES[type] ?? humanizeEnum(type);
}

export function actionLabel(action: AuditAction): string {
  return humanizeEnum(action);
}

export function channelLabel(channel: Channel): string {
  return channel === 'MCP' || channel === 'API' ? channel : humanizeEnum(channel);
}

/** Badge tone of an action, by its verb. */
export function actionTone(action: AuditAction): BadgeTone {
  if (/(CREATED|APPLIED|REQUESTED|ACTIVATED|CHECKED_IN)$/.test(action)) return 'success';
  if (/(DELETED|DEACTIVATED|REJECTED|CANCELLED|REVOKED)$/.test(action)) return 'danger';
  if (/(APPROVED)$/.test(action)) return 'primary';
  if (/(LOGIN|LOGOUT|RESET|CHECKED_OUT)$/.test(action)) return 'neutral';
  return 'warning';
}

export const ENTITY_TYPE_OPTIONS = AUDIT_ENTITY_TYPES.map((value) => ({
  value,
  label: entityTypeLabel(value),
})).sort((a, b) => a.label.localeCompare(b.label));

export const ACTION_OPTIONS = AUDIT_ACTIONS.map((value) => ({
  value,
  label: actionLabel(value),
})).sort((a, b) => a.label.localeCompare(b.label));
