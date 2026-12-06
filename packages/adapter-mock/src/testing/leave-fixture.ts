/**
 * Group D (leave, approvals, leave calendar · B20–B22): opt-in leave data for the test
 * fixture, kept in its own file so it never conflicts with other groups' fixture additions.
 *
 *   createTestMockAdapter({ seed: () => createFixtureDataset(createLeaveFixture()) })
 *
 * Adds four leave types with policies, a ledger-backed 2026 balance per employee and type
 * (replaying the ledger reproduces every balance), and one public holiday (Christmas).
 * FIXTURE_TODAY (2026-12-07) is a Monday.
 */
import {
  asHolidayId,
  asLeaveBalanceId,
  asLeavePolicyId,
  asLeaveTransactionId,
  asLeaveTypeId,
} from '@hrms/domain';
import type {
  Holiday,
  LeaveBalance,
  LeaveBalanceTransaction,
  LeavePolicy,
  LeaveType,
} from '@hrms/domain';
import type { DemoDataset } from '@hrms/mock-data';
import { createFixtureDataset } from './fixture';

interface FixtureLeaveTypeSpec {
  code: string;
  name: string;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
  entitlement: number;
  maxConsecutiveDays: number | null;
  minNoticeDays: number;
}

const FIXTURE_LEAVE_TYPES: readonly FixtureLeaveTypeSpec[] = [
  {
    code: 'CASUAL',
    name: 'Casual Leave',
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
    entitlement: 12,
    maxConsecutiveDays: 3,
    minNoticeDays: 1,
  },
  {
    code: 'SICK',
    name: 'Sick Leave',
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
    entitlement: 10,
    maxConsecutiveDays: null,
    minNoticeDays: 0,
  },
  {
    code: 'EARNED',
    name: 'Earned Leave',
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: false,
    entitlement: 18,
    maxConsecutiveDays: 15,
    minNoticeDays: 7,
  },
  {
    code: 'UNPAID',
    name: 'Unpaid Leave',
    isPaid: false,
    requiresBalance: false,
    allowHalfDay: true,
    entitlement: 0,
    maxConsecutiveDays: 30,
    minNoticeDays: 3,
  },
];

/** Leave year of the fixture balances. */
export const FIXTURE_LEAVE_YEAR = 2026;

/** Ids used by {@link createLeaveFixture}. */
export const FIXTURE_LEAVE_IDS = {
  types: {
    casual: asLeaveTypeId('lt-casual'),
    sick: asLeaveTypeId('lt-sick'),
    earned: asLeaveTypeId('lt-earned'),
    unpaid: asLeaveTypeId('lt-unpaid'),
  },
  christmas: asHolidayId('hol-christmas'),
  /** `balance('emp-jordan-lee', 'CASUAL')` → `lb-jordan-lee-casual-2026`. */
  balance: (employeeId: string, code: string) =>
    asLeaveBalanceId(`lb-${employeeId.replace(/^emp-/, '')}-${code.toLowerCase()}-2026`),
} as const;

/** Leave types, policies, balances + GRANT ledger and a holiday, to spread into the fixture. */
export function createLeaveFixture(): Pick<
  DemoDataset,
  'leaveTypes' | 'leavePolicies' | 'leaveBalances' | 'leaveLedger' | 'holidays'
> {
  const leaveTypes: LeaveType[] = FIXTURE_LEAVE_TYPES.map((t) => ({
    id: asLeaveTypeId(`lt-${t.code.toLowerCase()}`),
    code: t.code,
    name: t.name,
    description: null,
    isPaid: t.isPaid,
    requiresBalance: t.requiresBalance,
    allowHalfDay: t.allowHalfDay,
    status: 'ACTIVE',
    version: 1,
  }));
  const refOf = (spec: FixtureLeaveTypeSpec) => ({
    id: asLeaveTypeId(`lt-${spec.code.toLowerCase()}`),
    code: spec.code,
    name: spec.name,
  });
  const leavePolicies: LeavePolicy[] = FIXTURE_LEAVE_TYPES.map((spec) => ({
    id: asLeavePolicyId(`lp-${spec.code.toLowerCase()}`),
    leaveType: refOf(spec),
    annualEntitlement: spec.entitlement,
    accrualMethod: 'ANNUAL_UPFRONT',
    carryForwardMax: 0,
    maxConsecutiveDays: spec.maxConsecutiveDays,
    minNoticeDays: spec.minNoticeDays,
    allowNegativeBalance: false,
    countHolidaysAndWeekends: false,
    effectiveFrom: '2025-01-01',
    version: 1,
  }));
  const leaveBalances: LeaveBalance[] = [];
  const leaveLedger: LeaveBalanceTransaction[] = [];
  for (const employee of createFixtureDataset().employees) {
    for (const spec of FIXTURE_LEAVE_TYPES) {
      const id = FIXTURE_LEAVE_IDS.balance(employee.id, spec.code);
      leaveBalances.push({
        id,
        employeeId: employee.id,
        leaveType: refOf(spec),
        leaveYear: FIXTURE_LEAVE_YEAR,
        entitled: spec.entitlement,
        carriedForward: 0,
        adjusted: 0,
        used: 0,
        pending: 0,
        available: spec.entitlement,
        requiresBalance: spec.requiresBalance,
        version: 1,
      });
      if (spec.entitlement > 0) {
        leaveLedger.push({
          id: asLeaveTransactionId(`ltx-fx-${String(leaveLedger.length + 1).padStart(3, '0')}`),
          leaveBalanceId: id,
          leaveRequestId: null,
          type: 'GRANT',
          amount: spec.entitlement,
          actor: null,
          note: 'Annual entitlement for 2026',
          createdAt: '2026-01-01T00:00:00.000Z',
        });
      }
    }
  }
  const holidays: Holiday[] = [
    {
      id: FIXTURE_LEAVE_IDS.christmas,
      date: '2026-12-25',
      name: 'Christmas Day',
      type: 'PUBLIC',
      description: null,
      version: 1,
    },
  ];
  return { leaveTypes, leavePolicies, leaveBalances, leaveLedger, holidays };
}
