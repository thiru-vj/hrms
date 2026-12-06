import type { HrmsServices } from '@hrms/data-access';
import type { MockContext } from '../context';
import { createApprovalService } from './approvals.mock';
import { createAttendanceService } from './attendance.mock';
import { createAuditService } from './audit.mock';
import { createAuthService } from './auth.mock';
import { createCorrectionService } from './corrections.mock';
import { createDashboardService } from './dashboards.mock';
import { createDepartmentService } from './departments.mock';
import { createDesignationService } from './designations.mock';
import { createEmployeeService } from './employees.mock';
import { createHolidayService } from './holidays.mock';
import { createLeavePolicyService } from './leave-policies.mock';
import { createLeaveTypeService } from './leave-types.mock';
import { createLeaveService } from './leave.mock';
import { createMeService } from './me.mock';
import { createNotificationService } from './notifications.mock';
import { createReportService } from './reports.mock';
import { createScheduleService } from './schedules.mock';
import { createSettingsService } from './settings.mock';
import { createSystemService } from './system.mock';

/**
 * Service key → factory. Complete by construction (`satisfies`), so a missing service is a
 * type error. Feature agents edit their own `*.mock.ts` file, never this one.
 */
export const MOCK_SERVICE_FACTORIES = {
  auth: createAuthService,
  me: createMeService,
  employees: createEmployeeService,
  departments: createDepartmentService,
  designations: createDesignationService,
  holidays: createHolidayService,
  schedules: createScheduleService,
  attendance: createAttendanceService,
  corrections: createCorrectionService,
  leave: createLeaveService,
  approvals: createApprovalService,
  leaveTypes: createLeaveTypeService,
  leavePolicies: createLeavePolicyService,
  notifications: createNotificationService,
  dashboards: createDashboardService,
  reports: createReportService,
  audit: createAuditService,
  settings: createSettingsService,
  system: createSystemService,
} as const satisfies { [K in keyof HrmsServices]: (ctx: MockContext) => HrmsServices[K] };

/** Build the raw (unwrapped) services. `createMockServices` wraps them in `withEngine`. */
export function buildMockServices(ctx: MockContext): HrmsServices {
  const services = {} as Record<keyof HrmsServices, unknown>;
  for (const [name, factory] of Object.entries(MOCK_SERVICE_FACTORIES)) {
    services[name as keyof HrmsServices] = (factory as (c: MockContext) => unknown)(ctx);
  }
  return services as unknown as HrmsServices;
}
