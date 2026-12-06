export const LeaveStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
} as const;
export type LeaveStatus = (typeof LeaveStatus)[keyof typeof LeaveStatus];
export const LEAVE_STATUSES: readonly LeaveStatus[] = Object.values(LeaveStatus);

/** Statuses that hold calendar slots and balance (doc 04 §3 exclusion constraint). */
export const ACTIVE_LEAVE_STATUSES: readonly LeaveStatus[] = [
  LeaveStatus.PENDING,
  LeaveStatus.APPROVED,
];

/**
 * Part of a day a leave covers at its start or end.
 * Start day: `SECOND_HALF` = afternoon only. End day: `FIRST_HALF` = morning only.
 */
export const LeaveSession = {
  FULL: 'FULL',
  FIRST_HALF: 'FIRST_HALF',
  SECOND_HALF: 'SECOND_HALF',
} as const;
export type LeaveSession = (typeof LeaveSession)[keyof typeof LeaveSession];
export const LEAVE_SESSIONS: readonly LeaveSession[] = Object.values(LeaveSession);

export const ApprovalStepStatus = {
  /** Not reached yet. */
  WAITING: 'WAITING',
  /** The step that is currently awaiting a decision. */
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  /** No eligible approver (no or inactive reporting manager). */
  SKIPPED: 'SKIPPED',
  /** Request ended (rejected / cancelled) before this step was reached. */
  CANCELLED: 'CANCELLED',
} as const;
export type ApprovalStepStatus = (typeof ApprovalStepStatus)[keyof typeof ApprovalStepStatus];
export const APPROVAL_STEP_STATUSES: readonly ApprovalStepStatus[] =
  Object.values(ApprovalStepStatus);

export const ApproverType = {
  REPORTING_MANAGER: 'REPORTING_MANAGER',
  ORG_ADMIN: 'ORG_ADMIN',
} as const;
export type ApproverType = (typeof ApproverType)[keyof typeof ApproverType];
export const APPROVER_TYPES: readonly ApproverType[] = Object.values(ApproverType);

export const AccrualMethod = { ANNUAL_UPFRONT: 'ANNUAL_UPFRONT', MONTHLY: 'MONTHLY' } as const;
export type AccrualMethod = (typeof AccrualMethod)[keyof typeof AccrualMethod];
export const ACCRUAL_METHODS: readonly AccrualMethod[] = Object.values(AccrualMethod);

/** `leave_balance_transactions.type` (doc 04 §4). */
export const LeaveTransactionType = {
  GRANT: 'GRANT',
  RESERVE: 'RESERVE',
  RELEASE: 'RELEASE',
  DEDUCT: 'DEDUCT',
  RESTORE: 'RESTORE',
  ADJUST: 'ADJUST',
  CARRY_FORWARD: 'CARRY_FORWARD',
} as const;
export type LeaveTransactionType = (typeof LeaveTransactionType)[keyof typeof LeaveTransactionType];
export const LEAVE_TRANSACTION_TYPES: readonly LeaveTransactionType[] =
  Object.values(LeaveTransactionType);

/** Well-known leave type codes; organizations may add custom codes. */
export const LeaveTypeCode = {
  CASUAL: 'CASUAL',
  SICK: 'SICK',
  EARNED: 'EARNED',
  UNPAID: 'UNPAID',
} as const;
export type LeaveTypeCode = (typeof LeaveTypeCode)[keyof typeof LeaveTypeCode];

/** Visibility scope of the leave calendar (B22). */
export const LeaveCalendarScope = { SELF: 'self', TEAM: 'team', ORG: 'org' } as const;
export type LeaveCalendarScope = (typeof LeaveCalendarScope)[keyof typeof LeaveCalendarScope];
export const LEAVE_CALENDAR_SCOPES: readonly LeaveCalendarScope[] =
  Object.values(LeaveCalendarScope);
