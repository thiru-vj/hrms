import type { AppError } from '@hrms/data-access';
import type { AdminDashboard, ManagerDashboard, StaffDashboard } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { dashboardKeys } from './keys';

/** Which dashboard a view model belongs to. */
export type DashboardKind = 'staff' | 'manager' | 'admin';

interface DashboardQueryOptions {
  /** `false` while the caller lacks the dashboard's permission (the service would refuse). */
  enabled?: boolean;
}

/** The signed-in employee's dashboard (any employee). */
export function useStaffDashboard(
  options: DashboardQueryOptions = {},
): UseQueryResult<StaffDashboard, AppError> {
  return useAppQuery({
    queryKey: (mode) => dashboardKeys.view(mode, 'staff'),
    queryFn: (services) => services.dashboards.staff(),
    enabled: options.enabled ?? true,
  });
}

/** The manager dashboard: direct reports, approval and correction queues (`employee:read:team`). */
export function useManagerDashboard(
  options: DashboardQueryOptions = {},
): UseQueryResult<ManagerDashboard, AppError> {
  return useAppQuery({
    queryKey: (mode) => dashboardKeys.view(mode, 'manager'),
    queryFn: (services) => services.dashboards.manager(),
    enabled: options.enabled ?? true,
  });
}

/** The organization dashboard (`employee:read:any`). */
export function useAdminDashboard(
  options: DashboardQueryOptions = {},
): UseQueryResult<AdminDashboard, AppError> {
  return useAppQuery({
    queryKey: (mode) => dashboardKeys.view(mode, 'admin'),
    queryFn: (services) => services.dashboards.admin(),
    enabled: options.enabled ?? true,
  });
}
