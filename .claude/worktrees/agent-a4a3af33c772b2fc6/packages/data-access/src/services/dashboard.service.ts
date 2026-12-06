import type { AdminDashboard, ManagerDashboard, StaffDashboard } from '@hrms/domain';

/** One aggregated view model per dashboard (doc 08 §3), computed server-side / in the mock. */
export interface DashboardService {
  /** Any signed-in employee. */
  staff(): Promise<StaffDashboard>;
  /** `employee:read:team`. */
  manager(): Promise<ManagerDashboard>;
  /** `employee:read:any`. */
  admin(): Promise<AdminDashboard>;
}
