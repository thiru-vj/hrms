import type { Route } from 'next';
import {
  Bell,
  BriefcaseBusiness,
  BuildingComplex,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChartColumn,
  ClipboardPen,
  Clock,
  Landmark,
  LayoutDashboard,
  ListChecks,
  Network,
  Palette,
  PartyPopper,
  ScrollText,
  Settings,
  Tags,
  UserRound,
  Users,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { routes } from '@/lib/routes';

/**
 * Permission names from docs/security/07-authorization-and-tenancy.md §1.
 *
 * TODO(post-merge): replace with `import type { Permission } from '@hrms/domain'`
 * once the domain package lands (B05), and delete this local union.
 */
export type NavPermission =
  | 'employee:read:self'
  | 'employee:update:self'
  | 'employee:read:team'
  | 'employee:read:any'
  | 'employee:create'
  | 'employee:update'
  | 'employee:deactivate'
  | 'employee:assign-manager'
  | 'user:assign-roles'
  | 'department:manage'
  | 'designation:manage'
  | 'department:read'
  | 'designation:read'
  | 'attendance:self'
  | 'attendance:read:team'
  | 'attendance:correction:review'
  | 'attendance:read:any'
  | 'leave:apply'
  | 'leave:read:self'
  | 'leave:cancel:self'
  | 'leave:approve'
  | 'leave:read:team'
  | 'leave:policy:manage'
  | 'leave:balance:adjust'
  | 'leave:read:any'
  | 'holiday:manage'
  | 'settings:manage'
  | 'schedule:manage'
  | 'report:read:team'
  | 'report:read:any'
  | 'audit:read';

export const NAV_GROUPS = ['Overview', 'People', 'Time', 'Leave', 'Insights', 'Admin'] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export interface NavItem {
  /** Stable id (used as React key and in tests). */
  id: string;
  label: string;
  href: Route;
  icon: LucideIcon;
  group: NavGroup;
  /**
   * Permission needed to see the item; `null` means every signed-in user.
   * Items are filtered by the session's permissions in B09/B10. Hiding is UX only:
   * the service layer enforces the same permission.
   */
  requiredPermission: NavPermission | null;
}

/**
 * Workspace navigation, in display order. Wider-scope permissions (`*:read:any`) are
 * granted alongside the team ones, so e.g. ADMIN also passes `employee:read:team`.
 */
export const navigation: readonly NavItem[] = [
  // Overview
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: routes.dashboard,
    icon: LayoutDashboard,
    group: 'Overview',
    requiredPermission: null,
  },
  {
    id: 'profile',
    label: 'My profile',
    href: routes.profile,
    icon: UserRound,
    group: 'Overview',
    requiredPermission: 'employee:read:self',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    href: routes.notifications,
    icon: Bell,
    group: 'Overview',
    requiredPermission: null,
  },

  // People
  {
    id: 'employees',
    label: 'Employees',
    href: routes.employees.list,
    icon: Users,
    group: 'People',
    requiredPermission: 'employee:read:team',
  },
  {
    id: 'departments',
    label: 'Departments',
    href: routes.departments.list,
    icon: BuildingComplex,
    group: 'People',
    requiredPermission: 'department:read',
  },
  {
    id: 'designations',
    label: 'Designations',
    href: routes.designations,
    icon: BriefcaseBusiness,
    group: 'People',
    requiredPermission: 'designation:read',
  },

  // Time
  {
    id: 'attendance',
    label: 'My attendance',
    href: routes.attendance.mine,
    icon: Clock,
    group: 'Time',
    requiredPermission: 'attendance:self',
  },
  {
    id: 'attendance-team',
    label: 'Team attendance',
    href: routes.attendance.team,
    icon: UsersRound,
    group: 'Time',
    requiredPermission: 'attendance:read:team',
  },
  {
    id: 'attendance-organization',
    label: 'Organization attendance',
    href: routes.attendance.organization,
    icon: Network,
    group: 'Time',
    requiredPermission: 'attendance:read:any',
  },
  {
    id: 'attendance-corrections',
    label: 'Corrections',
    href: routes.attendance.corrections,
    icon: ClipboardPen,
    group: 'Time',
    requiredPermission: 'attendance:self',
  },
  {
    id: 'holidays',
    label: 'Holidays',
    href: routes.holidays,
    icon: PartyPopper,
    group: 'Time',
    requiredPermission: null,
  },

  // Leave
  {
    id: 'leave',
    label: 'My leave',
    href: routes.leave.mine,
    icon: CalendarDays,
    group: 'Leave',
    requiredPermission: 'leave:read:self',
  },
  {
    id: 'leave-calendar',
    label: 'Leave calendar',
    href: routes.leave.calendar,
    icon: CalendarRange,
    group: 'Leave',
    requiredPermission: 'leave:read:self',
  },
  {
    id: 'approvals',
    label: 'Approvals',
    href: routes.approvals,
    icon: ListChecks,
    group: 'Leave',
    requiredPermission: 'leave:approve',
  },

  // Insights
  {
    id: 'reports',
    label: 'Reports',
    href: routes.reports.list,
    icon: ChartColumn,
    group: 'Insights',
    requiredPermission: 'report:read:team',
  },
  {
    id: 'audit-logs',
    label: 'Audit logs',
    href: routes.auditLogs,
    icon: ScrollText,
    group: 'Insights',
    requiredPermission: 'audit:read',
  },

  // Admin
  {
    id: 'settings-company',
    label: 'Company',
    href: routes.settings.company,
    icon: Landmark,
    group: 'Admin',
    requiredPermission: 'settings:manage',
  },
  {
    id: 'settings-schedules',
    label: 'Work schedules',
    href: routes.settings.schedules,
    icon: CalendarClock,
    group: 'Admin',
    requiredPermission: 'schedule:manage',
  },
  {
    id: 'settings-leave-types',
    label: 'Leave types',
    href: routes.settings.leaveTypes,
    icon: Tags,
    group: 'Admin',
    requiredPermission: 'leave:policy:manage',
  },
  {
    id: 'settings-leave-policies',
    label: 'Leave policies',
    href: routes.settings.leavePolicies,
    icon: Settings,
    group: 'Admin',
    requiredPermission: 'leave:policy:manage',
  },
];

/** Development-only links (never shown in production builds). */
export const devNavigation: readonly NavItem[] = [
  {
    id: 'dev-design-system',
    label: 'Design system',
    href: routes.dev.designSystem,
    icon: Palette,
    group: 'Admin',
    requiredPermission: null,
  },
];

export interface NavSection {
  group: NavGroup;
  items: NavItem[];
}

/**
 * Group items in `NAV_GROUPS` order, dropping empty groups. `canSee` is the permission
 * filter; until the session lands (B09) every item is visible.
 */
export function groupNavigation(
  items: readonly NavItem[],
  canSee: (item: NavItem) => boolean = () => true,
): NavSection[] {
  return NAV_GROUPS.map((group) => ({
    group,
    items: items.filter((item) => item.group === group && canSee(item)),
  })).filter((section) => section.items.length > 0);
}
