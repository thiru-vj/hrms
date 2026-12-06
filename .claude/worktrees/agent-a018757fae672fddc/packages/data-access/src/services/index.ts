import type { ApprovalService } from './approval.service';
import type { AttendanceService } from './attendance.service';
import type { AuditService } from './audit.service';
import type { AuthService } from './auth.service';
import type { CorrectionService } from './correction.service';
import type { DashboardService } from './dashboard.service';
import type { DepartmentService } from './department.service';
import type { DesignationService } from './designation.service';
import type { EmployeeService } from './employee.service';
import type { HolidayService } from './holiday.service';
import type { LeavePolicyService, LeaveTypeService } from './leave-admin.service';
import type { LeaveService } from './leave.service';
import type { MeService } from './me.service';
import type { NotificationService } from './notification.service';
import type { ReportService } from './report.service';
import type { ScheduleService } from './schedule.service';
import type { SettingsService } from './settings.service';
import type { SystemService } from './system.service';

/**
 * Every data operation the UI can perform (doc 11 §4). Each adapter (mock, REST, …)
 * implements the whole aggregate; methods it cannot serve yet throw
 * `AppError('server', 'NOT_IMPLEMENTED_IN_DEMO')` (see `createStubService`).
 */
export interface HrmsServices {
  auth: AuthService;
  me: MeService;
  employees: EmployeeService;
  departments: DepartmentService;
  designations: DesignationService;
  holidays: HolidayService;
  schedules: ScheduleService;
  attendance: AttendanceService;
  corrections: CorrectionService;
  leave: LeaveService;
  approvals: ApprovalService;
  leaveTypes: LeaveTypeService;
  leavePolicies: LeavePolicyService;
  notifications: NotificationService;
  dashboards: DashboardService;
  reports: ReportService;
  audit: AuditService;
  settings: SettingsService;
  system: SystemService;
}

export type ServiceName = keyof HrmsServices;

export const SERVICE_NAMES = [
  'auth',
  'me',
  'employees',
  'departments',
  'designations',
  'holidays',
  'schedules',
  'attendance',
  'corrections',
  'leave',
  'approvals',
  'leaveTypes',
  'leavePolicies',
  'notifications',
  'dashboards',
  'reports',
  'audit',
  'settings',
  'system',
] as const satisfies readonly ServiceName[];

export type * from './approval.service';
export type * from './attendance.service';
export type * from './audit.service';
export type * from './auth.service';
export type * from './correction.service';
export type * from './dashboard.service';
export type * from './department.service';
export type * from './designation.service';
export type * from './employee.service';
export type * from './holiday.service';
export type * from './leave-admin.service';
export type * from './leave.service';
export type * from './me.service';
export type * from './notification.service';
export type * from './report.service';
export type * from './schedule.service';
export type * from './settings.service';
export type * from './shared';
export type * from './system.service';
