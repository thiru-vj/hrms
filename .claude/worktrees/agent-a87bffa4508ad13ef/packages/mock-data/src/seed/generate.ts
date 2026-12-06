/**
 * `generateDemoDataset`: the whole demo organization for `today`, deterministic in
 * `(seed, today, timeZone)`. No `Math.random`, no system clock.
 */
import { addDays } from '@hrms/shared-utils';
import { DEMO_DATASET_SCHEMA_VERSION } from '../dataset';
import type { DemoDataset, GenerateDemoDatasetOptions } from '../dataset';
import { buildAttendance } from './attendance';
import { buildAuditLogs } from './audit';
import { createSeedContext } from './context';
import { buildCorrections } from './corrections';
import { buildDepartments } from './departments';
import type { DepartmentKey } from './departments';
import { buildDesignations } from './designations';
import { DEMO_ROSTER, DEPARTMENT_HEAD_KEYS, buildEmployees, employeeIdFor } from './employees';
import type { RosterEntry } from './employees';
import { buildHolidays } from './holidays';
import { buildLeave, buildLeaveTypes } from './leave';
import { buildNotifications } from './notifications';
import { buildOrganization } from './organization';
import { buildSchedules } from './schedules';
import { buildSessions, buildUsers } from './users';

export function generateDemoDataset(options: GenerateDemoDatasetOptions): DemoDataset {
  return buildDemoDataset(options, DEMO_ROSTER);
}

/** The generator pipeline for any roster (the factories use a seven-person one). */
export function buildDemoDataset(
  options: GenerateDemoDatasetOptions,
  roster: readonly RosterEntry[],
): DemoDataset {
  const ctx = createSeedContext(options);
  const { organization, settings } = buildOrganization(ctx);

  const { employees, foundedOn } = buildEmployees(ctx, roster);
  const setupAt = ctx.clock.at(foundedOn, 9 * 60);
  const heads = Object.fromEntries(
    Object.entries(DEPARTMENT_HEAD_KEYS).map(([k, key]) => [k, employeeIdFor(key)]),
  ) as Record<DepartmentKey, ReturnType<typeof employeeIdFor>>;
  const departments = buildDepartments(employees, heads, setupAt);
  const designations = buildDesignations(employees, setupAt);
  const users = buildUsers(ctx, employees);
  const sessions = buildSessions(ctx);
  const { schedules, scheduleAssignments } = buildSchedules(employees, setupAt);
  const holidays = buildHolidays(ctx);

  const { leaveTypes, leavePolicies } = buildLeaveTypes(addDays(foundedOn, 30));
  const leave = buildLeave(ctx, {
    employees,
    users,
    holidays,
    settings,
    leaveTypes,
    leavePolicies,
  });

  const rawAttendance = buildAttendance(ctx, {
    employees,
    schedules,
    holidays,
    leaveRequests: leave.leaveRequests,
    settings,
  });
  const {
    corrections,
    attendance,
    events: correctionEvents,
  } = buildCorrections(ctx, {
    employees,
    users,
    attendance: rawAttendance,
    holidays,
    settings,
  });

  const notifications = buildNotifications(ctx, {
    employees,
    users,
    holidays,
    leaveRequests: leave.leaveRequests,
    leaveEvents: leave.events,
    correctionEvents,
    attendance,
  });
  const auditLogs = buildAuditLogs(ctx, {
    employees,
    users,
    holidays,
    leaveRequests: leave.leaveRequests,
    leaveEvents: leave.events,
    corrections,
    correctionEvents,
  });

  return {
    meta: {
      schemaVersion: DEMO_DATASET_SCHEMA_VERSION,
      seed: options.seed,
      generatedFor: options.today,
      timeZone: options.timeZone,
    },
    organization,
    settings,
    users,
    employees,
    departments,
    designations,
    schedules,
    scheduleAssignments,
    holidays,
    attendance,
    corrections,
    leaveTypes,
    leavePolicies,
    leaveBalances: leave.leaveBalances,
    leaveLedger: leave.leaveLedger,
    leaveRequests: leave.leaveRequests,
    notifications,
    auditLogs,
    sessions,
    sequences: { employeeCode: employees.length + 1 },
  };
}
