import type { AttendanceFilter, AttendanceStatus, CorrectionStatus } from '@hrms/domain';
import { formatTime } from '@hrms/shared-utils';
import type { BadgeTone } from '@hrms/ui-web';
import {
  Ban,
  CalendarOff,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock3,
  Hourglass,
  Moon,
  PartyPopper,
  Plane,
  Undo2,
  type LucideIcon,
} from 'lucide-react';

/** `null` = no record yet ("not marked"). */
export type DayStatus = AttendanceStatus | null;

interface StatusStyle {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
  /** Token classes for a calendar cell of this status. */
  cell: string;
}

const NOT_MARKED: StatusStyle = {
  label: 'Not marked',
  tone: 'muted',
  icon: CircleDashed,
  cell: 'bg-transparent border-dashed',
};

/** Status → label, badge tone, icon and calendar cell colors (token classes only). */
export const ATTENDANCE_STATUS_STYLE: Readonly<Record<AttendanceStatus, StatusStyle>> = {
  PRESENT: {
    label: 'Present',
    tone: 'success',
    icon: CircleCheck,
    cell: 'bg-secondary-soft text-secondary-strong border-transparent',
  },
  HALF_DAY: {
    label: 'Half day',
    tone: 'warning',
    icon: Clock3,
    cell: 'bg-tertiary-soft text-tertiary-strong border-transparent',
  },
  ABSENT: {
    label: 'Absent',
    tone: 'danger',
    icon: CircleX,
    cell: 'bg-destructive-soft text-destructive-strong border-transparent',
  },
  ON_LEAVE: {
    label: 'On leave',
    tone: 'primary',
    icon: Plane,
    cell: 'bg-primary-soft text-primary border-transparent',
  },
  HOLIDAY: {
    label: 'Holiday',
    tone: 'neutral',
    icon: PartyPopper,
    cell: 'bg-elevated text-foreground border-transparent',
  },
  WEEKLY_OFF: {
    label: 'Weekly off',
    tone: 'muted',
    icon: Moon,
    cell: 'bg-background text-muted-foreground border-border',
  },
};

export function statusStyle(status: DayStatus): StatusStyle {
  return status === null ? NOT_MARKED : ATTENDANCE_STATUS_STYLE[status];
}

/** Labels of the team / organization status chips (stored statuses + derived buckets). */
export const ATTENDANCE_FILTER_LABEL: Readonly<Record<AttendanceFilter, string>> = {
  PRESENT: 'Present',
  LATE: 'Late',
  HALF_DAY: 'Half day',
  ABSENT: 'Absent',
  ON_LEAVE: 'On leave',
  HOLIDAY: 'Holiday',
  WEEKLY_OFF: 'Weekly off',
  NOT_MARKED: 'Not marked',
};

export const CORRECTION_STATUS_STYLE: Readonly<
  Record<CorrectionStatus, { label: string; tone: BadgeTone; icon: LucideIcon }>
> = {
  PENDING: { label: 'Pending', tone: 'warning', icon: Hourglass },
  APPROVED: { label: 'Approved', tone: 'success', icon: CircleCheck },
  REJECTED: { label: 'Rejected', tone: 'danger', icon: Ban },
  CANCELLED: { label: 'Cancelled', tone: 'muted', icon: Undo2 },
};

export const LEAVE_ICON = CalendarOff;

/** `09:41` style wall-clock time of an instant in `timeZone`, or `—`. */
export function timeIn(instant: string | null | undefined, timeZone: string): string {
  return instant ? formatTime(instant, { timeZone }) : '—';
}
