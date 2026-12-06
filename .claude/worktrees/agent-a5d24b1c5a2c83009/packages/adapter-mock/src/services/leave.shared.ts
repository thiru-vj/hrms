/**
 * Helpers shared by the leave, approvals, leave-types and leave-policies mock services
 * (B20–B22). Everything here reads or writes through `ctx`, and every rule comes from
 * `@hrms/domain` (`rules/leave`): this file only maps stored rows to the rule inputs.
 */
import {
  ApproverType,
  EmploymentStatus,
  LeaveStatus,
  UserStatus,
  asApprovalStepId,
  asLeaveBalanceId,
  asLeaveTransactionId,
  assessLeaveApplication,
  countLeaveDays,
  emptyBalance,
  findOverlappingLeave,
  grant,
  leaveYearOf,
  leaveYearRange,
} from '@hrms/domain';
import type {
  ActorRef,
  ApprovalStep,
  BalanceAmounts,
  BalanceChange,
  EmployeeId,
  IsoDate,
  LeaveAssessment,
  LeaveBalance,
  LeaveCalendarEntry,
  LeaveDayCount,
  LeavePolicy,
  LeaveRequest,
  LeaveRequestId,
  LeaveSpan,
  LeaveType,
  LeaveTypeId,
  LeaveTypeRef,
  LeaveWorkflow,
  UserId,
  WorkflowActor,
  WorkflowManager,
  WorkflowStep,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import type { MockContext } from '../context';
import type { Actor } from '../engine/actor';
import { mockErrors } from '../engine/errors';
import { matchesSearch } from '../engine/query';

// ---------------------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------------------

export function toLeaveTypeRef(type: Pick<LeaveType, 'id' | 'code' | 'name'>): LeaveTypeRef {
  return { id: type.id, code: type.code, name: type.name };
}

/** The `ActorRef` of a user id (`null` when the user is gone). */
export function actorRefOf(ctx: MockContext, userId: UserId | null): ActorRef | null {
  if (userId === null) return null;
  const user = ctx.db.findById('users', userId);
  return user ? { userId: user.id, employeeId: user.employeeId, name: user.displayName } : null;
}

export function actorRefFromActor(actor: Actor): ActorRef {
  return {
    userId: actor.user.id,
    employeeId: actor.user.employeeId,
    name: actor.employee?.fullName ?? actor.user.displayName,
  };
}

export function workflowActor(actor: Actor): WorkflowActor {
  return { userId: actor.user.id, roles: actor.roles };
}

/** Today in the employee's zone (falls back to the organization zone). */
export function todayFor(
  ctx: MockContext,
  employee: Pick<EmployeeRow, 'timeZone'> | null,
): IsoDate {
  return employee?.timeZone ? ctx.clock.todayIn(employee.timeZone) : ctx.clock.today();
}

export function leaveYearFor(ctx: MockContext, date: IsoDate): number {
  return leaveYearOf(date, ctx.db.data.settings.leaveYearStartMonth);
}

/** The policy in force for a type on `date`: the latest `effectiveFrom` ≤ date (else the earliest). */
export function policyFor(
  ctx: MockContext,
  leaveTypeId: LeaveTypeId,
  date: IsoDate,
): LeavePolicy | null {
  const policies = ctx.db
    .query('leavePolicies', (p) => p.leaveType.id === leaveTypeId)
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? -1 : 1));
  const inForce = policies.filter((p) => p.effectiveFrom <= date);
  return inForce.at(-1) ?? policies[0] ?? null;
}

/** An ACTIVE leave type, or a `VALIDATION_ERROR` on `leaveTypeId`. */
export function requireActiveType(ctx: MockContext, leaveTypeId: LeaveTypeId): LeaveType {
  const type = ctx.db.findById('leaveTypes', leaveTypeId);
  if (type?.status !== 'ACTIVE') {
    throw mockErrors.validation('leaveTypeId', 'Choose an active leave type.');
  }
  return type;
}

export function findBalance(
  ctx: MockContext,
  employeeId: EmployeeId,
  leaveTypeId: LeaveTypeId,
  year: number,
): LeaveBalance | null {
  return (
    ctx.db.query(
      'leaveBalances',
      (b) => b.employeeId === employeeId && b.leaveType.id === leaveTypeId && b.leaveYear === year,
    )[0] ?? null
  );
}

/** Opening amounts of a balance that does not exist yet: the policy's annual entitlement. */
function openingAmounts(policy: LeavePolicy | null): BalanceAmounts {
  return { ...emptyBalance(), entitled: policy?.annualEntitlement ?? 0 };
}

/**
 * The balance used for a preview: the stored one, or what {@link ensureBalance} would open
 * (never written).
 */
export function balanceForPreview(
  ctx: MockContext,
  employeeId: EmployeeId,
  type: LeaveType,
  year: number,
  policy: LeavePolicy | null,
): BalanceAmounts {
  return findBalance(ctx, employeeId, type.id, year) ?? openingAmounts(policy);
}

/**
 * The stored balance for an employee, type and leave year. A missing one (e.g. a request
 * in next leave year) is opened with a `GRANT` of the policy's annual entitlement, like
 * the yearly job would have done.
 */
export function ensureBalance(
  ctx: MockContext,
  employeeId: EmployeeId,
  type: LeaveType,
  year: number,
): LeaveBalance {
  const existing = findBalance(ctx, employeeId, type.id, year);
  if (existing) return existing;
  const { to } = leaveYearRange(year, ctx.db.data.settings.leaveYearStartMonth);
  const policy = policyFor(ctx, type.id, to);
  const opened: LeaveBalance = {
    id: asLeaveBalanceId(ctx.ids.next('lb')),
    employeeId,
    leaveType: toLeaveTypeRef(type),
    leaveYear: year,
    ...emptyBalance(),
    available: 0,
    requiresBalance: type.requiresBalance,
    version: 1,
  };
  ctx.db.insert('leaveBalances', opened);
  const entitlement = policy?.annualEntitlement ?? 0;
  if (entitlement <= 0) return opened;
  return writeBalanceChange(
    ctx,
    opened,
    grant(opened, entitlement, { note: `Annual entitlement for ${String(year)}` }),
    null,
  );
}

/** Persist a `rules/leave/balance` result: the new amounts plus its ledger rows. */
export function writeBalanceChange(
  ctx: MockContext,
  balance: LeaveBalance,
  change: BalanceChange<LeaveBalance>,
  actor: ActorRef | null,
): LeaveBalance {
  if (change.entries.length === 0) return balance;
  const { entitled, carriedForward, adjusted, used, pending, available } = change.balance;
  const next = ctx.db.update('leaveBalances', balance.id, {
    entitled,
    carriedForward,
    adjusted,
    used,
    pending,
    available,
  });
  const createdAt = ctx.clock.nowIso();
  for (const entry of change.entries) {
    ctx.db.insert('leaveLedger', {
      id: asLeaveTransactionId(ctx.ids.next('ltx')),
      leaveBalanceId: balance.id,
      leaveRequestId: entry.leaveRequestId,
      type: entry.type,
      amount: entry.amount,
      actor,
      note: entry.note,
      createdAt,
    });
  }
  return next;
}

// ---------------------------------------------------------------------------------------
// Assessment (preview + apply)
// ---------------------------------------------------------------------------------------

export interface LeaveAssessmentResult {
  type: LeaveType;
  policy: LeavePolicy | null;
  year: number;
  count: LeaveDayCount;
  assessment: LeaveAssessment;
}

/** Count the days and run every policy check of `assessLeaveApplication` for `employee`. */
export function assessFor(
  ctx: MockContext,
  employee: EmployeeRow,
  input: LeaveSpan & { leaveTypeId: LeaveTypeId },
): LeaveAssessmentResult {
  const type = requireActiveType(ctx, input.leaveTypeId);
  const span: LeaveSpan = {
    startDate: input.startDate,
    endDate: input.endDate,
    startSession: input.startSession,
    endSession: input.endSession,
  };
  const policy = policyFor(ctx, type.id, span.startDate);
  const settings = ctx.db.data.settings;
  const count = countLeaveDays({
    ...span,
    weekendDays: settings.weekendDays,
    holidays: ctx.db.get('holidays'),
    countHolidaysAndWeekends: policy?.countHolidaysAndWeekends ?? false,
  });
  const year = leaveYearFor(ctx, span.startDate);
  if (leaveYearFor(ctx, span.endDate) !== year) {
    throw mockErrors.validation(
      'endDate',
      'A leave cannot span two leave years. Split it into two requests.',
    );
  }
  const existing = ctx.db.query('leaveRequests', (r) => r.employee.id === employee.id);
  const assessment = assessLeaveApplication({
    span,
    count,
    leaveType: type,
    policy,
    balance: balanceForPreview(ctx, employee.id, type, year, policy),
    today: todayFor(ctx, employee),
    overlapping: findOverlappingLeave(span, existing) !== null,
  });
  return { type, policy, year, count, assessment };
}

// ---------------------------------------------------------------------------------------
// Workflow ↔ stored request
// ---------------------------------------------------------------------------------------

/** The user id of an employee's login, or `null`. */
export function userIdOfEmployee(ctx: MockContext, employeeId: EmployeeId): UserId | null {
  return ctx.db.findById('employees', employeeId)?.userId ?? null;
}

function isCurrent(e: Pick<EmployeeRow, 'employmentStatus'>): boolean {
  return (
    e.employmentStatus === EmploymentStatus.ACTIVE ||
    e.employmentStatus === EmploymentStatus.ON_NOTICE
  );
}

/** The applicant's reporting manager as the workflow sees it at submission. */
export function workflowManagerOf(ctx: MockContext, employee: EmployeeRow): WorkflowManager | null {
  const manager = employee.manager ? ctx.db.findById('employees', employee.manager.id) : undefined;
  if (!manager) return null;
  const user = manager.userId ? ctx.db.findById('users', manager.userId) : undefined;
  return {
    employeeId: manager.id,
    userId: user?.id ?? null,
    active: isCurrent(manager) && user?.status === UserStatus.ACTIVE,
  };
}

/** A stored request as a domain workflow (step ids are kept as extra fields). */
export function toWorkflow(
  ctx: MockContext,
  request: LeaveRequest,
): LeaveWorkflow<WorkflowStep & { id: ApprovalStep['id'] }> {
  const applicantUserId = userIdOfEmployee(ctx, request.employee.id);
  if (applicantUserId === null) throw mockErrors.of('INVALID_STATE_TRANSITION');
  return {
    status: request.status,
    currentStep: request.currentStep,
    applicantUserId,
    steps: request.approvalSteps.map((s) => ({
      id: s.id,
      stepOrder: s.stepOrder,
      approverType: s.approverType,
      assignedApproverId: s.assignedApprover?.userId ?? null,
      status: s.status,
      actedBy: s.actedBy?.userId ?? null,
      actedAt: s.actedAt,
      comment: s.comment,
      override: s.override,
    })),
  };
}

/** Workflow steps back to stored `ApprovalStep`s (refs resolved from the users table). */
export function toApprovalSteps(
  ctx: MockContext,
  requestId: LeaveRequestId,
  steps: readonly WorkflowStep[],
): ApprovalStep[] {
  return steps.map((s) => ({
    id: asApprovalStepId(`${requestId}-s${String(s.stepOrder)}`),
    stepOrder: s.stepOrder,
    approverType: s.approverType,
    assignedApprover: actorRefOf(ctx, s.assignedApproverId),
    status: s.status,
    actedBy: actorRefOf(ctx, s.actedBy),
    actedAt: s.actedAt,
    comment: s.comment,
    override: s.override,
  }));
}

/** Active admins (the ORG_ADMIN approver pool), minus `exclude`. */
export function adminUserIds(ctx: MockContext, exclude: readonly (UserId | null)[] = []): UserId[] {
  return ctx.db
    .query('users', (u) => u.status === UserStatus.ACTIVE && u.roles.includes('ADMIN'))
    .map((u) => u.id)
    .filter((id) => !exclude.includes(id));
}

/** Who must act on the request's current step (assigned manager, or the admin pool). */
export function nextApproverIds(
  ctx: MockContext,
  request: LeaveRequest,
  exclude: readonly (UserId | null)[] = [],
): UserId[] {
  const step = request.approvalSteps.find((s) => s.stepOrder === request.currentStep);
  if (request.status !== LeaveStatus.PENDING || !step) return [];
  if (step.approverType === ApproverType.REPORTING_MANAGER && step.assignedApprover) {
    return exclude.includes(step.assignedApprover.userId) ? [] : [step.assignedApprover.userId];
  }
  return adminUserIds(ctx, exclude);
}

// ---------------------------------------------------------------------------------------
// Projections
// ---------------------------------------------------------------------------------------

export function toCalendarEntry(request: LeaveRequest): LeaveCalendarEntry {
  return {
    requestId: request.id,
    employee: request.employee,
    leaveType: request.leaveType,
    startDate: request.startDate,
    endDate: request.endDate,
    startSession: request.startSession,
    endSession: request.endSession,
    totalDays: request.totalDays,
    status: request.status,
  };
}

/** Does the request's date range intersect `[from, to]` (either bound optional)? */
export function overlapsDates(
  request: Pick<LeaveRequest, 'startDate' | 'endDate'>,
  from: IsoDate | undefined,
  to: IsoDate | undefined,
): boolean {
  return (
    (from === undefined || request.endDate >= from) && (to === undefined || request.startDate <= to)
  );
}

/** `"Casual Leave · 14 Dec – 15 Dec (2 days)"` for notification bodies. */
export function describeRequest(request: LeaveRequest): string {
  const range =
    request.startDate === request.endDate
      ? request.startDate
      : `${request.startDate} – ${request.endDate}`;
  const days = `${String(request.totalDays)} day${request.totalDays === 1 ? '' : 's'}`;
  return `${request.leaveType.name} · ${range} (${days})`;
}

/** Free-text match used by the approval queue (employee name / code, type, reason). */
export function matchesLeaveSearch(request: LeaveRequest, q: string | undefined): boolean {
  return matchesSearch(q, [
    request.employee.fullName,
    request.employee.employeeCode,
    request.leaveType.name,
    request.reason,
  ]);
}

/** Look up a balance for a request (approval detail panel). */
export function balanceOfRequest(ctx: MockContext, request: LeaveRequest): LeaveBalance | null {
  return findBalance(
    ctx,
    request.employee.id,
    request.leaveType.id,
    leaveYearFor(ctx, request.startDate),
  );
}
