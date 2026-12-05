import type { Route } from 'next';

/**
 * Typed route builders: the only place that spells out URL paths.
 * Static paths are checked against the generated typed routes (`typedRoutes: true`);
 * dynamic builders encode their segment and are cast once, here.
 */

const segment = (value: string | number) => encodeURIComponent(String(value));

const withQuery = (path: string, query: Record<string, string | undefined>): Route => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, value);
  }
  const search = params.toString();
  return (search ? `${path}?${search}` : path) as Route;
};

export const routes = {
  home: '/' satisfies Route,

  // Public
  login: (options: { next?: string } = {}): Route => withQuery('/login', { next: options.next }),
  forgotPassword: '/forgot-password' satisfies Route,
  resetPassword: (options: { token?: string } = {}): Route =>
    withQuery('/reset-password', { token: options.token }),
  forbidden: '/forbidden' satisfies Route,

  // Workspace
  dashboard: '/dashboard' satisfies Route,
  profile: '/profile' satisfies Route,
  employees: {
    list: '/employees' satisfies Route,
    new: '/employees/new' satisfies Route,
    detail: (employeeId: string): Route => `/employees/${segment(employeeId)}` as Route,
    edit: (employeeId: string): Route => `/employees/${segment(employeeId)}/edit` as Route,
  },
  departments: {
    list: '/departments' satisfies Route,
    detail: (departmentId: string): Route => `/departments/${segment(departmentId)}` as Route,
  },
  designations: '/designations' satisfies Route,
  attendance: {
    mine: '/attendance' satisfies Route,
    team: '/attendance/team' satisfies Route,
    organization: '/attendance/organization' satisfies Route,
    corrections: '/attendance/corrections' satisfies Route,
  },
  leave: {
    mine: '/leave' satisfies Route,
    calendar: '/leave/calendar' satisfies Route,
  },
  approvals: '/approvals' satisfies Route,
  holidays: '/holidays' satisfies Route,
  reports: {
    list: '/reports' satisfies Route,
    detail: (reportType: string): Route => `/reports/${segment(reportType)}` as Route,
  },
  notifications: '/notifications' satisfies Route,
  auditLogs: '/audit-logs' satisfies Route,
  settings: {
    company: '/settings/company' satisfies Route,
    schedules: '/settings/schedules' satisfies Route,
    leaveTypes: '/settings/leave-types' satisfies Route,
    leavePolicies: '/settings/leave-policies' satisfies Route,
  },

  // Development only
  dev: {
    designSystem: '/_dev/design-system' satisfies Route,
  },
} as const;
