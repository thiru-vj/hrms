import type {
  AccrualMethod,
  ApprovalStepStatus,
  ApproverType,
  LeaveSession,
  LeaveStatus,
  LeaveTransactionType,
} from '../enums/leave';
import type { RecordStatus } from '../enums/people';
import type {
  ApprovalStepId,
  EmployeeId,
  IsoDate,
  IsoInstant,
  LeaveBalanceId,
  LeavePolicyId,
  LeaveRequestId,
  LeaveTransactionId,
  LeaveTypeId,
} from '../ids';
import type { ActorRef, EmployeeRef, LeaveTypeRef, Timestamps, Versioned } from './common';
import type { Holiday } from './holiday';

export interface LeaveType extends Versioned {
  id: LeaveTypeId;
  /** `CASUAL | SICK | EARNED | UNPAID` or a custom code. */
  code: string;
  name: string;
  description: string | null;
  isPaid: boolean;
  /** `false` (e.g. unpaid): never blocks on balance; days are recorded as DEDUCT only. */
  requiresBalance: boolean;
  allowHalfDay: boolean;
  status: RecordStatus;
}

export interface LeavePolicy extends Versioned {
  id: LeavePolicyId;
  leaveType: LeaveTypeRef;
  /** Days per leave year. */
  annualEntitlement: number;
  accrualMethod: AccrualMethod;
  carryForwardMax: number;
  /** `null` = no limit. */
  maxConsecutiveDays: number | null;
  minNoticeDays: number;
  allowNegativeBalance: boolean;
  /** Count weekends and holidays inside a range as leave days (e.g. maternity leave). */
  countHolidaysAndWeekends: boolean;
  effectiveFrom: IsoDate;
}

/** The numeric part of a balance; the input of `rules/leave/balance`. */
export interface BalanceAmounts {
  entitled: number;
  carriedForward: number;
  adjusted: number;
  used: number;
  pending: number;
}

export interface LeaveBalance extends BalanceAmounts, Versioned {
  id: LeaveBalanceId;
  employeeId: EmployeeId;
  leaveType: LeaveTypeRef;
  /** Leave year label: the calendar year the leave year starts in. */
  leaveYear: number;
  /** Derived: entitled + carriedForward + adjusted − used − pending. */
  available: number;
  requiresBalance: boolean;
}

/** One ledger row (`leave_balance_transactions`). Signs follow doc 04 §4. */
export interface LeaveBalanceTransaction {
  id: LeaveTransactionId;
  leaveBalanceId: LeaveBalanceId;
  leaveRequestId: LeaveRequestId | null;
  type: LeaveTransactionType;
  amount: number;
  actor: ActorRef | null;
  note: string | null;
  createdAt: IsoInstant;
}

export interface ApprovalStep {
  id: ApprovalStepId;
  stepOrder: number;
  approverType: ApproverType;
  /** Assigned approver; `null` = any admin (ORG_ADMIN pool) or skipped. */
  assignedApprover: ActorRef | null;
  status: ApprovalStepStatus;
  actedBy: ActorRef | null;
  actedAt: IsoInstant | null;
  comment: string | null;
  /** An admin acted on a manager step (audited as override). */
  override: boolean;
}

export interface LeaveRequest extends Versioned, Timestamps {
  id: LeaveRequestId;
  employee: EmployeeRef;
  leaveType: LeaveTypeRef;
  startDate: IsoDate;
  endDate: IsoDate;
  startSession: LeaveSession;
  endSession: LeaveSession;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  /** `stepOrder` of the step awaiting a decision; `null` once decided. */
  currentStep: number | null;
  approvalSteps: ApprovalStep[];
  submittedAt: IsoInstant;
  decidedAt: IsoInstant | null;
  cancelledAt: IsoInstant | null;
  cancellationReason: string | null;
}

/** Why a day inside a leave range does or does not count. */
export const LeaveDayKind = {
  WORKING: 'WORKING',
  WEEKEND: 'WEEKEND',
  HOLIDAY: 'HOLIDAY',
} as const;
export type LeaveDayKind = (typeof LeaveDayKind)[keyof typeof LeaveDayKind];

export interface LeaveDayBreakdown {
  date: IsoDate;
  kind: LeaveDayKind;
  /** Days counted for this date: 0, 0.5 or 1. */
  counted: number;
  holidayName: string | null;
}

export const LeaveWarningCode = {
  INSUFFICIENT_LEAVE_BALANCE: 'INSUFFICIENT_LEAVE_BALANCE',
  NEGATIVE_BALANCE: 'NEGATIVE_BALANCE',
  LEAVE_OVERLAP: 'LEAVE_OVERLAP',
  HALF_DAY_NOT_ALLOWED: 'HALF_DAY_NOT_ALLOWED',
  MIN_NOTICE_NOT_MET: 'MIN_NOTICE_NOT_MET',
  MAX_CONSECUTIVE_EXCEEDED: 'MAX_CONSECUTIVE_EXCEEDED',
  INCLUDES_NON_WORKING_DAYS: 'INCLUDES_NON_WORKING_DAYS',
  NO_WORKING_DAYS: 'NO_WORKING_DAYS',
  STARTS_IN_PAST: 'STARTS_IN_PAST',
} as const;
export type LeaveWarningCode = (typeof LeaveWarningCode)[keyof typeof LeaveWarningCode];

export interface LeaveWarning {
  code: LeaveWarningCode;
  message: string;
  /** A blocking warning means `apply` would fail with the same input. */
  blocking: boolean;
}

/** `POST /leave-requests/preview`: day count + balance impact, before submitting. */
export interface LeavePreview {
  leaveType: LeaveTypeRef;
  days: number;
  breakdown: LeaveDayBreakdown[];
  requiresBalance: boolean;
  /** `null` when the type does not track a balance. */
  balanceBefore: number | null;
  balanceAfter: number | null;
  warnings: LeaveWarning[];
  /** `true` when no warning is blocking. */
  canSubmit: boolean;
}

/** A leave shown on calendars (only PENDING and APPROVED requests). */
export interface LeaveCalendarEntry {
  requestId: LeaveRequestId;
  employee: EmployeeRef;
  leaveType: LeaveTypeRef;
  startDate: IsoDate;
  endDate: IsoDate;
  startSession: LeaveSession;
  endSession: LeaveSession;
  totalDays: number;
  status: LeaveStatus;
}

export interface LeaveCalendarView {
  from: IsoDate;
  to: IsoDate;
  entries: LeaveCalendarEntry[];
  holidays: Holiday[];
}

/** Detail panel of the approval queue (B21): request + applicant balance + team overlap. */
export interface ApprovalContext {
  request: LeaveRequest;
  balance: LeaveBalance | null;
  /** Other team members' active leave overlapping the request dates. */
  teamOverlaps: LeaveCalendarEntry[];
  /** Whether the current user may approve / reject right now. */
  canAct: boolean;
  /** Acting would be an admin override of a manager step. */
  isOverride: boolean;
}
