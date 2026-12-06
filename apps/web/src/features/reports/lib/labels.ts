import {
  ATTENDANCE_FILTERS,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  REPORT_CATALOG,
  REPORT_TYPES,
  type AttendanceFilter,
  type AttendanceStatus,
  type Availability,
  type EmploymentStatus,
  type EmploymentType,
  type Permission,
  type ReportDefinition,
  type ReportType,
} from '@hrms/domain';
import type { BadgeTone } from '@hrms/ui-web';
import {
  ChartColumn,
  Building2,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock3,
  Moon,
  PartyPopper,
  Plane,
  Users,
  type LucideIcon,
} from 'lucide-react';

export function isReportType(value: string): value is ReportType {
  return (REPORT_TYPES as readonly string[]).includes(value);
}

export function reportDefinition(type: ReportType): ReportDefinition {
  const definition = REPORT_CATALOG.find((d) => d.type === type);
  if (!definition) throw new Error(`Unknown report type: ${type}`);
  return definition;
}

/** Reports the user may open: holding any of the report's permissions. */
export function availableReports(
  can: (permission: Permission) => boolean,
): readonly ReportDefinition[] {
  return REPORT_CATALOG.filter((d) => d.permissions.some((p) => can(p)));
}

export const REPORT_ICON: Readonly<Record<ReportType, LucideIcon>> = {
  employees: Users,
  attendance: CalendarCheck2,
  'attendance-monthly': CalendarDays,
  'leave-utilization': ChartColumn,
  departments: Building2,
  availability: CalendarRange,
};

interface Style {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
}

export const ATTENDANCE_STATUS_STYLE: Readonly<Record<AttendanceStatus, Style>> = {
  PRESENT: { label: 'Present', tone: 'success', icon: CircleCheck },
  HALF_DAY: { label: 'Half day', tone: 'warning', icon: Clock3 },
  ABSENT: { label: 'Absent', tone: 'danger', icon: CircleX },
  ON_LEAVE: { label: 'On leave', tone: 'primary', icon: Plane },
  HOLIDAY: { label: 'Holiday', tone: 'neutral', icon: PartyPopper },
  WEEKLY_OFF: { label: 'Weekly off', tone: 'muted', icon: Moon },
};

export const NOT_MARKED_STYLE: Style = { label: 'Not marked', tone: 'muted', icon: CircleDashed };

const ATTENDANCE_FILTER_LABEL: Readonly<Record<AttendanceFilter, string>> = {
  ...Object.fromEntries(
    Object.entries(ATTENDANCE_STATUS_STYLE).map(([status, style]) => [status, style.label]),
  ),
  LATE: 'Late',
  NOT_MARKED: 'Not marked',
} as Record<AttendanceFilter, string>;

export const ATTENDANCE_FILTER_OPTIONS = ATTENDANCE_FILTERS.map((value) => ({
  value,
  label: ATTENDANCE_FILTER_LABEL[value],
}));

export const AVAILABILITY_STYLE: Readonly<Record<Availability, Style>> = {
  AVAILABLE: { label: 'Available', tone: 'success', icon: CircleCheck },
  HALF_DAY_LEAVE: { label: 'Half-day leave', tone: 'warning', icon: Clock3 },
  ON_LEAVE: { label: 'On leave', tone: 'primary', icon: Plane },
  HOLIDAY: { label: 'Holiday', tone: 'neutral', icon: PartyPopper },
  WEEKLY_OFF: { label: 'Weekly off', tone: 'muted', icon: Moon },
};

export const EMPLOYMENT_STATUS_STYLE: Readonly<Record<EmploymentStatus, Style>> = {
  ACTIVE: { label: 'Active', tone: 'success', icon: CircleCheck },
  ON_NOTICE: { label: 'On notice', tone: 'warning', icon: Clock3 },
  INACTIVE: { label: 'Inactive', tone: 'muted', icon: CircleDashed },
  TERMINATED: { label: 'Terminated', tone: 'danger', icon: CircleX },
};

export const EMPLOYMENT_STATUS_OPTIONS = EMPLOYMENT_STATUSES.map((value) => ({
  value,
  label: EMPLOYMENT_STATUS_STYLE[value].label,
}));

export const EMPLOYMENT_TYPE_LABEL: Readonly<Record<EmploymentType, string>> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
};

export const EMPLOYMENT_TYPE_OPTIONS = EMPLOYMENT_TYPES.map((value) => ({
  value,
  label: EMPLOYMENT_TYPE_LABEL[value],
}));

/** Pick one style property per value (for `badgeColumn`). */
export function styleMap<V extends string>(
  styles: Readonly<Record<V, Style>>,
): { tone: (v: V) => BadgeTone; label: (v: V) => string; icon: (v: V) => LucideIcon } {
  return {
    tone: (v) => styles[v].tone,
    label: (v) => styles[v].label,
    icon: (v) => styles[v].icon,
  };
}
