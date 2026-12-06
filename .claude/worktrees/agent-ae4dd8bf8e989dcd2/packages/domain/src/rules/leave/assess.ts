/**
 * Policy checks for a leave application. Produces the warnings of a `LeavePreview` and
 * lets `apply` fail with the same rules (`assertCanSubmit`).
 */
import { diffDays } from '@hrms/shared-utils';
import { DomainError } from '../../errors';
import type { DomainErrorCode } from '../../errors';
import type { IsoDate } from '../../ids';
import { LeaveDayKind, LeaveWarningCode } from '../../models/leave';
import type { BalanceAmounts, LeaveWarning } from '../../models/leave';
import { available } from './balance';
import type { LeaveDayCount } from './count-leave-days';
import { isHalfDaySpan } from './overlap';
import type { LeaveSpan } from './overlap';

export interface LeaveAssessmentInput {
  span: LeaveSpan;
  count: LeaveDayCount;
  leaveType: { name: string; allowHalfDay: boolean; requiresBalance: boolean };
  /** `null` = no policy configured: no notice / length limits, negative balance not allowed. */
  policy: {
    minNoticeDays: number;
    maxConsecutiveDays: number | null;
    allowNegativeBalance: boolean;
  } | null;
  /** The applicant's balance for the type and leave year; `null` = none yet (treated as 0). */
  balance: BalanceAmounts | null;
  /** Today in the applicant's zone. */
  today: IsoDate;
  /** An active request already covers part of the span. */
  overlapping: boolean;
}

export interface LeaveAssessment {
  days: number;
  balanceBefore: number | null;
  balanceAfter: number | null;
  warnings: LeaveWarning[];
  canSubmit: boolean;
}

export function assessLeaveApplication(input: LeaveAssessmentInput): LeaveAssessment {
  const { span, count, leaveType, policy, today } = input;
  const warnings: LeaveWarning[] = [];
  const warn = (code: LeaveWarningCode, message: string, blocking: boolean): void => {
    warnings.push({ code, message, blocking });
  };

  if (input.overlapping) {
    warn(
      LeaveWarningCode.LEAVE_OVERLAP,
      'These dates overlap another pending or approved leave.',
      true,
    );
  }
  if (isHalfDaySpan(span) && !leaveType.allowHalfDay) {
    warn(
      LeaveWarningCode.HALF_DAY_NOT_ALLOWED,
      `${leaveType.name} cannot be taken as a half day.`,
      true,
    );
  }
  if (count.days === 0) {
    warn(LeaveWarningCode.NO_WORKING_DAYS, 'The selected dates contain no working days.', true);
  } else if (count.breakdown.some((d) => d.kind !== LeaveDayKind.WORKING && d.counted === 0)) {
    warn(
      LeaveWarningCode.INCLUDES_NON_WORKING_DAYS,
      'Weekends and holidays inside the range are not counted.',
      false,
    );
  }

  const noticeDays = diffDays(span.startDate, today);
  if (noticeDays < 0) {
    warn(LeaveWarningCode.STARTS_IN_PAST, 'This leave starts in the past.', false);
  }
  if (policy && policy.minNoticeDays > 0 && noticeDays < policy.minNoticeDays) {
    warn(
      LeaveWarningCode.MIN_NOTICE_NOT_MET,
      `${leaveType.name} needs at least ${policy.minNoticeDays} day(s) notice.`,
      true,
    );
  }
  if (policy?.maxConsecutiveDays != null && count.days > policy.maxConsecutiveDays) {
    warn(
      LeaveWarningCode.MAX_CONSECUTIVE_EXCEEDED,
      `${leaveType.name} allows at most ${policy.maxConsecutiveDays} consecutive day(s).`,
      true,
    );
  }

  let balanceBefore: number | null = null;
  let balanceAfter: number | null = null;
  if (leaveType.requiresBalance) {
    balanceBefore = input.balance ? available(input.balance) : 0;
    balanceAfter = balanceBefore - count.days;
    if (balanceAfter < 0) {
      if (policy?.allowNegativeBalance) {
        warn(
          LeaveWarningCode.NEGATIVE_BALANCE,
          'This leave will take your balance below zero.',
          false,
        );
      } else {
        warn(
          LeaveWarningCode.INSUFFICIENT_LEAVE_BALANCE,
          `Insufficient balance: ${balanceBefore} available, ${count.days} requested.`,
          true,
        );
      }
    }
  }

  return {
    days: count.days,
    balanceBefore,
    balanceAfter,
    warnings,
    canSubmit: !warnings.some((w) => w.blocking),
  };
}

const ERROR_CODE_BY_WARNING: Partial<Record<LeaveWarningCode, DomainErrorCode>> = {
  [LeaveWarningCode.LEAVE_OVERLAP]: 'LEAVE_OVERLAP',
  [LeaveWarningCode.INSUFFICIENT_LEAVE_BALANCE]: 'INSUFFICIENT_LEAVE_BALANCE',
  [LeaveWarningCode.HALF_DAY_NOT_ALLOWED]: 'HALF_DAY_NOT_ALLOWED',
};

/** Throw the first blocking warning as a `DomainError` (what `apply` does). */
export function assertCanSubmit(assessment: LeaveAssessment): void {
  const blocking = assessment.warnings.find((w) => w.blocking);
  if (blocking) {
    throw new DomainError(
      ERROR_CODE_BY_WARNING[blocking.code] ?? 'VALIDATION_ERROR',
      blocking.message,
      {
        details: { warning: blocking.code },
      },
    );
  }
}
