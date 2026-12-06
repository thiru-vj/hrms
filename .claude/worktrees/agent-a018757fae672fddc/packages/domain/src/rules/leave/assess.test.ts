import { describe, expect, it } from 'vitest';
import type { BalanceAmounts } from '../../models/leave';
import { assertCanSubmit, assessLeaveApplication } from './assess';
import type { LeaveAssessmentInput } from './assess';
import { countLeaveDays } from './count-leave-days';
import { leaveYearOf, leaveYearRange } from './leave-year';
import type { LeaveSpan } from './overlap';

const balance: BalanceAmounts = {
  entitled: 3,
  carriedForward: 0,
  adjusted: 0,
  used: 0,
  pending: 0,
};
const mon: LeaveSpan = {
  startDate: '2026-12-07',
  startSession: 'FULL',
  endDate: '2026-12-07',
  endSession: 'FULL',
};
const week: LeaveSpan = { ...mon, endDate: '2026-12-14' };
const half: LeaveSpan = { ...mon, startSession: 'FIRST_HALF', endSession: 'FIRST_HALF' };
const weekend: LeaveSpan = { ...mon, startDate: '2026-12-12', endDate: '2026-12-13' };

function input(
  span: LeaveSpan,
  overrides: Partial<LeaveAssessmentInput> = {},
): LeaveAssessmentInput {
  return {
    span,
    count: countLeaveDays({
      ...span,
      weekendDays: [6, 7],
      holidays: [],
      countHolidaysAndWeekends: false,
    }),
    leaveType: { name: 'Casual', allowHalfDay: true, requiresBalance: true },
    policy: { minNoticeDays: 0, maxConsecutiveDays: null, allowNegativeBalance: false },
    balance,
    today: '2026-12-05',
    overlapping: false,
    ...overrides,
  };
}

describe('assessLeaveApplication', () => {
  it('a clean application', () => {
    const a = assessLeaveApplication(input(mon));
    expect(a).toEqual({
      days: 1,
      balanceBefore: 3,
      balanceAfter: 2,
      warnings: [],
      canSubmit: true,
    });
    expect(() => {
      assertCanSubmit(a);
    }).not.toThrow();
  });

  it.each([
    ['overlap', input(mon, { overlapping: true }), 'LEAVE_OVERLAP', true, 'LEAVE_OVERLAP'],
    [
      'half day not allowed',
      input(half, { leaveType: { name: 'Earned', allowHalfDay: false, requiresBalance: true } }),
      'HALF_DAY_NOT_ALLOWED',
      true,
      'HALF_DAY_NOT_ALLOWED',
    ],
    ['only a weekend', input(weekend), 'NO_WORKING_DAYS', true, 'VALIDATION_ERROR'],
    [
      'min notice',
      input(mon, {
        policy: { minNoticeDays: 7, maxConsecutiveDays: null, allowNegativeBalance: false },
      }),
      'MIN_NOTICE_NOT_MET',
      true,
      'VALIDATION_ERROR',
    ],
    [
      'max consecutive',
      input(week, {
        balance: { ...balance, entitled: 20 },
        policy: { minNoticeDays: 0, maxConsecutiveDays: 3, allowNegativeBalance: false },
      }),
      'MAX_CONSECUTIVE_EXCEEDED',
      true,
      'VALIDATION_ERROR',
    ],
    [
      'insufficient balance',
      input(week),
      'INSUFFICIENT_LEAVE_BALANCE',
      true,
      'INSUFFICIENT_LEAVE_BALANCE',
    ],
  ] as const)('%s → blocking %s', (_name, i, warning, blocking, errorCode) => {
    const a = assessLeaveApplication(i);
    expect(a.warnings.find((w) => w.code === warning)).toMatchObject({ blocking });
    expect(a.canSubmit).toBe(false);
    expect(() => {
      assertCanSubmit(a);
    }).toThrow(expect.objectContaining({ code: errorCode }));
  });

  it('non-blocking warnings', () => {
    const a = assessLeaveApplication(
      input(week, {
        today: '2026-12-10',
        policy: { minNoticeDays: 0, maxConsecutiveDays: null, allowNegativeBalance: true },
      }),
    );
    expect(a.warnings.map((w) => w.code).sort()).toEqual(
      ['INCLUDES_NON_WORKING_DAYS', 'NEGATIVE_BALANCE', 'STARTS_IN_PAST'].sort(),
    );
    expect(a.canSubmit).toBe(true);
    expect(a.balanceAfter).toBe(-3);
  });

  it('types without a balance report no balance and never block on it', () => {
    const a = assessLeaveApplication(
      input(week, {
        leaveType: { name: 'Unpaid', allowHalfDay: true, requiresBalance: false },
        balance: null,
      }),
    );
    expect(a.balanceBefore).toBeNull();
    expect(a.balanceAfter).toBeNull();
    expect(a.canSubmit).toBe(true);
  });

  it('a missing balance counts as zero; no policy means no notice limit', () => {
    const a = assessLeaveApplication(input(mon, { balance: null, policy: null }));
    expect(a.balanceBefore).toBe(0);
    expect(a.warnings.map((w) => w.code)).toEqual(['INSUFFICIENT_LEAVE_BALANCE']);
  });
});

describe('leave year', () => {
  it.each([
    ['2026-12-05', 1, 2026],
    ['2027-02-10', 4, 2026],
    ['2027-04-01', 4, 2027],
    ['2026-03-31', 4, 2025],
  ])('%s with start month %s → %s', (date, startMonth, year) => {
    expect(leaveYearOf(date, startMonth)).toBe(year);
  });

  it('ranges', () => {
    expect(leaveYearRange(2026, 1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(leaveYearRange(2026, 4)).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(leaveYearRange(2027, 3)).toEqual({ from: '2027-03-01', to: '2028-02-29' });
    expect(() => leaveYearRange(2026, 13)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    );
    expect(() => leaveYearOf('2026-01-01', 0)).toThrow();
  });
});
