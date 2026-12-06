/**
 * Group F (dashboards, B23) test fixture, kept apart from `fixture.ts` so parallel groups
 * don't collide.
 *
 * `createDashboardsFixture()` = the attendance fixture (schedule, holiday 2026-11-30, a week
 * of records, two pending corrections) + the leave fixture (types, policies, 2026 balances,
 * Christmas), plus a few employment changes so the headcount tiles have known values:
 * - Taylor Brooks joined on 2026-12-01 (a joiner this month).
 * - Morgan Hale is ON_NOTICE, leaving on 2026-12-31 (a leaver this month, still current).
 * - Casey Diaz is INACTIVE since 2026-11-30 (not on the books today, not a leaver this month).
 *
 * FIXTURE_TODAY (2026-12-07) is a Monday; "now" is 10:00 local.
 */
import type { DemoDataset, EmployeeRow } from '@hrms/mock-data';
import { createAttendanceFixture } from './attendance-fixture';
import { createLeaveFixture } from './leave-fixture';

const CHANGES: Record<string, Partial<EmployeeRow>> = {
  'emp-taylor-brooks': { dateOfJoining: '2026-12-01' },
  'emp-morgan-hale': { employmentStatus: 'ON_NOTICE', dateOfExit: '2026-12-31' },
  'emp-casey-diaz': { employmentStatus: 'INACTIVE', dateOfExit: '2026-11-30' },
};

export function createDashboardsFixture(): DemoDataset {
  const base = createAttendanceFixture();
  const leave = createLeaveFixture();
  return createAttendanceFixture({
    ...leave,
    holidays: [...base.holidays, ...leave.holidays],
    employees: base.employees.map((e) => ({ ...e, ...CHANGES[e.id] })),
  });
}
