/**
 * Leave approval state machine (doc 07 §3, doc 04 `leave_approval_steps`).
 *
 * - `submit` snapshots the policy: step 1 → reporting manager (SKIPPED when there is no,
 *   an inactive or an account-less manager), step 2 → ORG_ADMIN pool (any admin).
 * - Only the assigned approver (or any admin for an ORG_ADMIN step) may act. Admins may act
 *   on a manager step as an override (`override = true`, audited).
 * - Self-approval is forbidden; an admin's own request needs a different admin.
 * - An actor decides at most once per request; acting again, or acting on a decided
 *   request, is `INVALID_STATE_TRANSITION`.
 *
 * Functions are pure and generic: extra fields on the state and its steps (ids, …) survive.
 */
import { ApprovalStepStatus, ApproverType, LeaveStatus } from '../../enums/leave';
import { Role } from '../../enums/people';
import { DomainError } from '../../errors';
import type { EmployeeId, IsoDate, IsoInstant, UserId } from '../../ids';

export interface ApprovalPolicySnapshot {
  steps: readonly ApproverType[];
}

/** Default chain: reporting manager, then any admin. */
export const DEFAULT_APPROVAL_POLICY: ApprovalPolicySnapshot = {
  steps: [ApproverType.REPORTING_MANAGER, ApproverType.ORG_ADMIN],
};

export interface WorkflowApplicant {
  userId: UserId;
  employeeId: EmployeeId;
}

/** The applicant's reporting manager at submission time. */
export interface WorkflowManager {
  employeeId: EmployeeId;
  /** `null` when the manager has no login account (cannot act → step skipped). */
  userId: UserId | null;
  active: boolean;
}

export interface WorkflowActor {
  userId: UserId;
  roles: readonly Role[];
}

export interface WorkflowStep {
  stepOrder: number;
  approverType: ApproverType;
  /** Assigned approver for manager steps; `null` = ORG_ADMIN pool (or skipped). */
  assignedApproverId: UserId | null;
  status: ApprovalStepStatus;
  actedBy: UserId | null;
  actedAt: IsoInstant | null;
  comment: string | null;
  override: boolean;
}

export interface LeaveWorkflow<S extends WorkflowStep = WorkflowStep> {
  status: LeaveStatus;
  /** `stepOrder` of the PENDING step; `null` once decided. */
  currentStep: number | null;
  applicantUserId: UserId;
  steps: S[];
}

export type WorkflowEvent = 'STEP_APPROVED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

/** What the caller must do to the balance after the transition (see `rules/leave/balance`). */
export type BalanceAction = 'NONE' | 'DEDUCT' | 'RELEASE' | 'RESTORE';

export interface WorkflowTransition<W extends LeaveWorkflow> {
  workflow: W;
  event: WorkflowEvent;
  balanceAction: BalanceAction;
  /** Admin override of a manager step, or an admin cancelling someone else's leave. */
  override: boolean;
  /** Step acted on, or `null` for cancellation. */
  stepOrder: number | null;
}

export type ApprovalRight =
  | { allowed: true; override: boolean }
  | { allowed: false; code: DomainError['code']; message: string };

function isAdmin(actor: WorkflowActor): boolean {
  return actor.roles.includes(Role.ADMIN);
}

function stepAt<S extends WorkflowStep>(
  workflow: LeaveWorkflow<S>,
  order: number | null,
): S | null {
  return order === null ? null : (workflow.steps.find((s) => s.stepOrder === order) ?? null);
}

/**
 * Build the initial workflow for a new request. All steps start WAITING except skipped ones;
 * the first non-skipped step becomes PENDING. If every policy step is skipped, an ORG_ADMIN
 * step is appended so a request is never auto-approved.
 */
export function submit(
  policy: ApprovalPolicySnapshot,
  applicant: WorkflowApplicant,
  manager: WorkflowManager | null,
): LeaveWorkflow {
  const steps: WorkflowStep[] = policy.steps.map((approverType, index) => {
    const base = {
      stepOrder: index + 1,
      approverType,
      actedBy: null,
      actedAt: null,
      comment: null,
      override: false,
    };
    if (approverType === ApproverType.ORG_ADMIN) {
      return { ...base, assignedApproverId: null, status: ApprovalStepStatus.WAITING };
    }
    const eligible =
      manager !== null &&
      manager.active &&
      manager.userId !== null &&
      manager.userId !== applicant.userId;
    return eligible
      ? { ...base, assignedApproverId: manager.userId, status: ApprovalStepStatus.WAITING }
      : { ...base, assignedApproverId: null, status: ApprovalStepStatus.SKIPPED };
  });

  if (!steps.some((s) => s.status === ApprovalStepStatus.WAITING)) {
    steps.push({
      stepOrder: steps.length + 1,
      approverType: ApproverType.ORG_ADMIN,
      assignedApproverId: null,
      status: ApprovalStepStatus.WAITING,
      actedBy: null,
      actedAt: null,
      comment: null,
      override: false,
    });
  }

  const first = steps.find((s) => s.status === ApprovalStepStatus.WAITING);
  if (first) first.status = ApprovalStepStatus.PENDING;
  return {
    status: LeaveStatus.PENDING,
    currentStep: first?.stepOrder ?? null,
    applicantUserId: applicant.userId,
    steps,
  };
}

/** Can `actor` approve or reject the current step? Never throws. */
export function approvalRight(workflow: LeaveWorkflow, actor: WorkflowActor): ApprovalRight {
  const step = stepAt(workflow, workflow.currentStep);
  if (workflow.status !== LeaveStatus.PENDING || step?.status !== ApprovalStepStatus.PENDING) {
    return {
      allowed: false,
      code: 'INVALID_STATE_TRANSITION',
      message: `This request is ${workflow.status.toLowerCase()} and can no longer be decided.`,
    };
  }
  if (actor.userId === workflow.applicantUserId) {
    return {
      allowed: false,
      code: 'SELF_APPROVAL_NOT_ALLOWED',
      message: 'You cannot approve or reject your own leave request.',
    };
  }
  if (workflow.steps.some((s) => s.actedBy === actor.userId)) {
    return {
      allowed: false,
      code: 'INVALID_STATE_TRANSITION',
      message: 'You have already acted on this request.',
    };
  }
  if (step.approverType === ApproverType.REPORTING_MANAGER) {
    if (step.assignedApproverId === actor.userId) return { allowed: true, override: false };
    if (isAdmin(actor)) return { allowed: true, override: true };
  } else if (isAdmin(actor)) {
    return { allowed: true, override: false };
  }
  return {
    allowed: false,
    code: 'NOT_AN_APPROVER',
    message: 'You are not an approver for the current step of this request.',
  };
}

function assertRight(workflow: LeaveWorkflow, actor: WorkflowActor): { override: boolean } {
  const right = approvalRight(workflow, actor);
  if (!right.allowed) throw new DomainError(right.code, right.message);
  return right;
}

export interface DecisionInput {
  comment: string | null;
  at: IsoInstant;
}

/**
 * Approve the current step. The next WAITING step becomes PENDING; after the last step the
 * request is APPROVED and the caller must `deduct` the balance.
 */
export function approveStep<W extends LeaveWorkflow>(
  workflow: W,
  actor: WorkflowActor,
  input: DecisionInput,
): WorkflowTransition<W> {
  const { override } = assertRight(workflow, actor);
  const current = workflow.currentStep;
  const comment = input.comment?.trim() ? input.comment.trim() : null;
  const next = workflow.steps.find(
    (s) => s.status === ApprovalStepStatus.WAITING && current !== null && s.stepOrder > current,
  );
  const steps = workflow.steps.map((s) => {
    if (s.stepOrder === current) {
      return {
        ...s,
        status: ApprovalStepStatus.APPROVED,
        actedBy: actor.userId,
        actedAt: input.at,
        comment,
        override,
      };
    }
    if (s === next) return { ...s, status: ApprovalStepStatus.PENDING };
    return s;
  });
  const final = next === undefined;
  return {
    workflow: {
      ...workflow,
      steps,
      status: final ? LeaveStatus.APPROVED : LeaveStatus.PENDING,
      currentStep: final ? null : next.stepOrder,
    },
    event: final ? 'APPROVED' : 'STEP_APPROVED',
    balanceAction: final ? 'DEDUCT' : 'NONE',
    override,
    stepOrder: current,
  };
}

/** Reject at the current step (comment required). Later steps are CANCELLED; release the balance. */
export function reject<W extends LeaveWorkflow>(
  workflow: W,
  actor: WorkflowActor,
  input: DecisionInput,
): WorkflowTransition<W> {
  const comment = input.comment?.trim() ?? '';
  if (comment === '') {
    throw new DomainError('VALIDATION_ERROR', 'A comment is required to reject a request.', {
      field: 'comment',
    });
  }
  const { override } = assertRight(workflow, actor);
  const current = workflow.currentStep;
  const steps = workflow.steps.map((s) => {
    if (s.stepOrder === current) {
      return {
        ...s,
        status: ApprovalStepStatus.REJECTED,
        actedBy: actor.userId,
        actedAt: input.at,
        comment,
        override,
      };
    }
    if (s.status === ApprovalStepStatus.WAITING) {
      return { ...s, status: ApprovalStepStatus.CANCELLED };
    }
    return s;
  });
  return {
    workflow: { ...workflow, steps, status: LeaveStatus.REJECTED, currentStep: null },
    event: 'REJECTED',
    balanceAction: 'RELEASE',
    override,
    stepOrder: current,
  };
}

export interface CancelInput {
  at: IsoInstant;
  /** Today in the applicant's zone. */
  today: IsoDate;
  /** First day of the leave. */
  startDate: IsoDate;
}

/**
 * Cancel a request.
 * - PENDING: the applicant (or an admin, as override) may cancel → release the balance.
 * - APPROVED: the applicant may cancel before the start date; an admin at any time
 *   (override) → restore the balance.
 * - REJECTED / CANCELLED, or an approved leave that already started → INVALID_STATE_TRANSITION.
 */
export function cancel<W extends LeaveWorkflow>(
  workflow: W,
  actor: WorkflowActor,
  input: CancelInput,
): WorkflowTransition<W> {
  const isApplicant = actor.userId === workflow.applicantUserId;
  const admin = isAdmin(actor);
  if (workflow.status === LeaveStatus.REJECTED || workflow.status === LeaveStatus.CANCELLED) {
    throw new DomainError(
      'INVALID_STATE_TRANSITION',
      `A ${workflow.status.toLowerCase()} request cannot be cancelled.`,
    );
  }
  if (!isApplicant && !admin) {
    throw new DomainError('FORBIDDEN', 'Only the applicant or an admin can cancel this request.');
  }
  const wasApproved = workflow.status === LeaveStatus.APPROVED;
  const beforeStart = input.today < input.startDate;
  if (wasApproved && !beforeStart && !admin) {
    throw new DomainError(
      'INVALID_STATE_TRANSITION',
      'An approved leave can only be cancelled before it starts.',
    );
  }
  const steps = workflow.steps.map((s) =>
    s.status === ApprovalStepStatus.PENDING || s.status === ApprovalStepStatus.WAITING
      ? { ...s, status: ApprovalStepStatus.CANCELLED }
      : s,
  );
  return {
    workflow: { ...workflow, steps, status: LeaveStatus.CANCELLED, currentStep: null },
    event: 'CANCELLED',
    balanceAction: wasApproved ? 'RESTORE' : 'RELEASE',
    override: !isApplicant || (wasApproved && !beforeStart),
    stepOrder: null,
  };
}

/** The step awaiting a decision, if any. */
export function currentPendingStep<S extends WorkflowStep>(workflow: LeaveWorkflow<S>): S | null {
  const step = stepAt(workflow, workflow.currentStep);
  return step?.status === ApprovalStepStatus.PENDING ? step : null;
}
