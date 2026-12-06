import type { Permission } from '@hrms/domain';

/** The dashboards, highest first. */
export const DASHBOARD_KINDS = ['admin', 'manager', 'staff'] as const;
export type DashboardView = (typeof DASHBOARD_KINDS)[number];

export const DASHBOARD_LABEL: Record<DashboardView, string> = {
  admin: 'Organization',
  manager: 'My team',
  staff: 'My day',
};

/** The permission each dashboard's service method requires (the port's contract). */
export const DASHBOARD_PERMISSION: Record<DashboardView, Permission> = {
  admin: 'employee:read:any',
  manager: 'employee:read:team',
  staff: 'employee:read:self',
};

const DAY_LABEL = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** `2026-12-03` → `Dec 3` (axis ticks; the date is a calendar date, so UTC). */
export function formatDayLabel(isoDate: string): string {
  return DAY_LABEL.format(new Date(`${isoDate}T00:00:00Z`));
}
