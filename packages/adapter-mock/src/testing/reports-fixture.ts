/**
 * Group G (reports · B24) test fixture, kept apart from the other groups' fixtures.
 *
 * `createReportsFixture()` = the attendance fixture (schedule, a week of attendance, the
 * 11-30 holiday) + the leave fixture (four types, 2026 balances, Christmas) + one approved
 * leave: Casey Diaz, Casual Leave, Thu 2026-12-03 → Fri 2026-12-04 (2 days, balance
 * used 2 / available 10). FIXTURE_TODAY (2026-12-07) is a Monday.
 */
import { asLeaveRequestId } from '@hrms/domain';
import type { LeaveRequest } from '@hrms/domain';
import type { DemoDataset } from '@hrms/mock-data';
import { createAttendanceFixture } from './attendance-fixture';
import { FIXTURE_IDS } from './fixture';
import { FIXTURE_LEAVE_IDS, createLeaveFixture } from './leave-fixture';

export const FIXTURE_REPORT_LEAVE_ID = asLeaveRequestId('lr-report-casey');

export function createReportsFixture(overrides: Partial<DemoDataset> = {}): DemoDataset {
  const base = createAttendanceFixture();
  const leave = createLeaveFixture();
  const casey = base.employees.find((e) => e.id === FIXTURE_IDS.employees.caseyDiaz);
  if (!casey) throw new Error('fixture: Casey Diaz missing');
  const casual = leave.leaveTypes.find((t) => t.id === FIXTURE_LEAVE_IDS.types.casual);
  if (!casual) throw new Error('fixture: Casual Leave missing');
  const request: LeaveRequest = {
    id: FIXTURE_REPORT_LEAVE_ID,
    employee: {
      id: casey.id,
      employeeCode: casey.employeeCode,
      fullName: casey.fullName,
      avatarUrl: null,
    },
    leaveType: { id: casual.id, code: casual.code, name: casual.name },
    startDate: '2026-12-03',
    endDate: '2026-12-04',
    startSession: 'FULL',
    endSession: 'FULL',
    totalDays: 2,
    reason: 'Family visit.',
    status: 'APPROVED',
    currentStep: null,
    approvalSteps: [],
    submittedAt: '2026-11-20T04:30:00.000Z',
    decidedAt: '2026-11-21T04:30:00.000Z',
    cancelledAt: null,
    cancellationReason: null,
    version: 2,
    createdAt: '2026-11-20T04:30:00.000Z',
    updatedAt: '2026-11-21T04:30:00.000Z',
  };
  const caseyCasual = FIXTURE_LEAVE_IDS.balance(casey.id, 'CASUAL');
  return {
    ...base,
    ...leave,
    holidays: [...base.holidays, ...leave.holidays],
    leaveBalances: leave.leaveBalances.map((b) =>
      b.id === caseyCasual ? { ...b, used: 2, available: b.available - 2 } : b,
    ),
    leaveRequests: [request],
    ...overrides,
  };
}
