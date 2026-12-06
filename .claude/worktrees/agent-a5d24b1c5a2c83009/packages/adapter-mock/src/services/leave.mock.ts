import type {
  LeaveRequestListQuery,
  LeaveRequestSortField,
  LeaveService,
  Page,
} from '@hrms/data-access';
import {
  LeaveStatus,
  adjust,
  approveStep,
  asLeaveRequestId,
  assertCanSubmit,
  cancel as cancelWorkflow,
  deduct,
  leaveRules,
  release,
  reserve,
  restore,
  submit,
} from '@hrms/domain';
import type {
  BalanceAction,
  BalanceChange,
  EmployeeId,
  LeaveBalance,
  LeaveCalendarView,
  LeaveRequest,
  LeaveRequestId,
  LeaveType,
  Permission,
  WorkflowTransition,
} from '@hrms/domain';
import { epochDay } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import type { Actor } from '../engine/actor';
import { mockErrors } from '../engine/errors';
import { eq, listItems } from '../engine/query';
import {
  actorRefFromActor,
  assessFor,
  describeRequest,
  ensureBalance,
  leaveYearFor,
  nextApproverIds,
  overlapsDates,
  policyFor,
  toApprovalSteps,
  toCalendarEntry,
  toLeaveTypeRef,
  toWorkflow,
  todayFor,
  userIdOfEmployee,
  workflowActor,
  workflowManagerOf,
  writeBalanceChange,
} from './leave.shared';

/** Who may read leave owned by an employee: self, the direct manager, or anyone with `any`. */
const READ_LEAVE = {
  selfPerm: 'leave:read:self',
  teamPerm: 'leave:read:team',
  anyPerm: 'leave:read:any',
} as const satisfies Record<string, Permission>;

/** The longest calendar window one call may ask for. */
const MAX_CALENDAR_DAYS = 400;

const link = (request: LeaveRequest) =>
  ({ entityType: 'LEAVE_REQUEST', entityId: request.id }) as const;

/** The `ListQuery` pipeline over leave requests (my requests, an employee's requests). */
export function listLeaveRequests(
  rows: readonly LeaveRequest[],
  query: LeaveRequestListQuery,
): Page<LeaveRequest> {
  return listItems<LeaveRequest, LeaveRequestSortField>(rows, query, {
    filters: [
      eq((r) => r.status, query.status),
      eq((r) => r.leaveType.id, query.leaveTypeId),
      query.from !== undefined || query.to !== undefined
        ? (r) => overlapsDates(r, query.from, query.to)
        : null,
    ],
    accessors: {
      startDate: (r) => r.startDate,
      submittedAt: (r) => r.submittedAt,
      status: (r) => r.status,
      totalDays: (r) => r.totalDays,
      leaveType: (r) => r.leaveType.name,
    },
    defaultSort: [{ field: 'submittedAt', direction: 'desc' }],
  });
}

/**
 * `leave` in demo mode (B20 balances / apply / my requests, B21 approve / reject, B22
 * calendar). Every rule comes from `@hrms/domain` `rules/leave`; the balance always equals
 * the replay of its ledger.
 */
export function createLeaveService(ctx: MockContext): LeaveService {
  const leaveTypeOrder = (): Map<string, number> =>
    new Map(ctx.db.get('leaveTypes').map((t, i) => [t.id, i]));

  const balancesOf = (employeeId: EmployeeId, year: number | undefined): LeaveBalance[] => {
    const leaveYear = year ?? leaveYearFor(ctx, ctx.clock.today());
    const order = leaveTypeOrder();
    const active = new Set(
      ctx.db.get('leaveTypes').flatMap((t) => (t.status === 'ACTIVE' ? [t.id] : [])),
    );
    return ctx.db
      .query(
        'leaveBalances',
        (b) =>
          b.employeeId === employeeId &&
          b.leaveYear === leaveYear &&
          (active.has(b.leaveType.id) || b.used + b.pending > 0),
      )
      .sort((a, b) => (order.get(a.leaveType.id) ?? 99) - (order.get(b.leaveType.id) ?? 99));
  };

  const requireEmployee = (actor: Actor) => {
    if (!actor.employee) throw mockErrors.forbidden({ reason: 'no employee profile' });
    return actor.employee;
  };

  /** The stored request, or `not_found` when it is outside the actor's scope. */
  const visibleRequest = (id: LeaveRequestId): LeaveRequest => {
    const request = ctx.db.findById('leaveRequests', id);
    if (!request) throw mockErrors.notFound({ id });
    ctx.requireVisible(request.employee.id, READ_LEAVE);
    return request;
  };

  const typeOf = (request: LeaveRequest): LeaveType => {
    const type = ctx.db.findById('leaveTypes', request.leaveType.id);
    if (!type) throw mockErrors.notFound({ leaveTypeId: request.leaveType.id });
    return type;
  };

  /** Apply the balance side of a workflow transition (`DEDUCT` / `RELEASE` / `RESTORE`). */
  const applyBalanceAction = (
    request: LeaveRequest,
    action: BalanceAction,
    actor: Actor,
    note: string | null,
  ): void => {
    if (action === 'NONE') return;
    const type = typeOf(request);
    const balance = ensureBalance(
      ctx,
      request.employee.id,
      type,
      leaveYearFor(ctx, request.startDate),
    );
    const options = {
      requiresBalance: type.requiresBalance,
      allowNegative: policyFor(ctx, type.id, request.startDate)?.allowNegativeBalance ?? false,
      leaveRequestId: request.id,
      note,
    };
    const op = { DEDUCT: deduct, RELEASE: release, RESTORE: restore }[action];
    const change: BalanceChange<LeaveBalance> = op(balance, request.totalDays, options);
    writeBalanceChange(ctx, balance, change, actorRefFromActor(actor));
  };

  /** Store the workflow result on the request (steps, status, decision stamps). */
  const saveTransition = (
    request: LeaveRequest,
    t: WorkflowTransition<ReturnType<typeof toWorkflow>>,
    version: number,
    extra: Partial<LeaveRequest> = {},
  ): LeaveRequest => {
    const now = ctx.clock.nowIso();
    return ctx.db.update(
      'leaveRequests',
      request.id,
      {
        status: t.workflow.status,
        currentStep: t.workflow.currentStep,
        approvalSteps: toApprovalSteps(ctx, request.id, t.workflow.steps),
        ...(t.event === 'APPROVED' || t.event === 'REJECTED' ? { decidedAt: now } : {}),
        ...extra,
      },
      { expectedVersion: version },
    );
  };

  /** Approve / reject: the shared part of both decisions. */
  const decide = (
    id: LeaveRequestId,
    kind: 'approve' | 'reject',
    input: { comment: string | null; version: number },
  ): LeaveRequest => {
    const actor = ctx.requirePermission('leave:approve');
    const request = ctx.db.findById('leaveRequests', id);
    if (!request) throw mockErrors.notFound({ id });
    // An approver sees their direct reports' requests (manager step) or every request (admin).
    ctx.requireVisible(request.employee.id, {
      teamPerm: 'leave:approve',
      anyPerm: 'leave:read:any',
    });
    return ctx.transaction(() => {
      const workflow = toWorkflow(ctx, request);
      const decision = { comment: input.comment, at: ctx.clock.nowIso() };
      const t =
        kind === 'approve'
          ? approveStep(workflow, workflowActor(actor), decision)
          : leaveRules.reject(workflow, workflowActor(actor), decision);
      const comment = t.workflow.steps.find((s) => s.stepOrder === t.stepOrder)?.comment ?? null;
      const after = saveTransition(request, t, input.version);
      applyBalanceAction(request, t.balanceAction, actor, kind === 'reject' ? comment : null);
      ctx.audit({
        action:
          t.event === 'APPROVED'
            ? 'LEAVE_APPROVED'
            : t.event === 'REJECTED'
              ? 'LEAVE_REJECTED'
              : 'LEAVE_STEP_APPROVED',
        entityType: 'LEAVE_REQUEST',
        entityId: request.id,
        entityLabel: `${request.employee.fullName} · ${describeRequest(request)}`,
        before: request,
        after,
        override: t.override,
      });

      const applicant = userIdOfEmployee(ctx, request.employee.id);
      const what = describeRequest(request);
      const by = actorRefFromActor(actor).name;
      if (t.event === 'STEP_APPROVED') {
        ctx.notify([applicant], {
          type: 'LEAVE_STEP_APPROVED',
          title: 'Your leave moved to the next approval step',
          body: `${by} approved your ${what}. It now needs final approval.`,
          link: link(request),
        });
        ctx.notify(nextApproverIds(ctx, after, [applicant, actor.user.id]), {
          type: 'LEAVE_APPROVAL_REQUIRED',
          title: `${request.employee.fullName} needs final approval`,
          body: `${what} is waiting at the admin step.`,
          link: link(request),
        });
      } else if (t.event === 'APPROVED') {
        ctx.notify([applicant], {
          type: 'LEAVE_APPROVED',
          title: 'Leave approved',
          body: `Your ${what} was approved by ${by}.`,
          link: link(request),
        });
      } else {
        ctx.notify([applicant], {
          type: 'LEAVE_REJECTED',
          title: 'Leave rejected',
          body: `${by} rejected your ${what}: “${comment ?? ''}”`,
          link: link(request),
        });
      }
      return after;
    });
  };

  return {
    types() {
      ctx.requireActor();
      return Promise.resolve(ctx.db.query('leaveTypes', (t) => t.status === 'ACTIVE'));
    },

    myBalances(year) {
      const actor = ctx.requirePermission('leave:read:self');
      if (!actor.employee) return Promise.resolve([]);
      return Promise.resolve(balancesOf(actor.employee.id, year));
    },

    employeeBalances(employeeId, year) {
      ctx.requireVisible(employeeId, READ_LEAVE);
      return Promise.resolve(balancesOf(employeeId, year));
    },

    balanceLedger(balanceId) {
      const balance = ctx.db.findById('leaveBalances', balanceId);
      if (!balance) throw mockErrors.notFound({ balanceId });
      ctx.requireVisible(balance.employeeId, READ_LEAVE);
      return Promise.resolve(
        ctx.db
          .query('leaveLedger', (t) => t.leaveBalanceId === balanceId)
          .map((t, i) => ({ t, i }))
          .sort((a, b) =>
            a.t.createdAt === b.t.createdAt ? a.i - b.i : a.t.createdAt < b.t.createdAt ? -1 : 1,
          )
          .map(({ t }) => t),
      );
    },

    adjustBalance(balanceId, input) {
      const actor = ctx.requirePermission('leave:balance:adjust');
      const note = input.note.trim();
      if (note === '') throw mockErrors.validation('note', 'Explain the adjustment.');
      return Promise.resolve(
        ctx.transaction(() => {
          const balance = ctx.db.getById('leaveBalances', balanceId);
          if (balance.version !== input.version) throw mockErrors.of('VERSION_CONFLICT');
          const policy = policyFor(ctx, balance.leaveType.id, ctx.clock.today());
          const change = adjust(balance, input.delta, {
            allowNegative: policy?.allowNegativeBalance ?? false,
            note,
          });
          const after = writeBalanceChange(ctx, balance, change, actorRefFromActor(actor));
          const employee = ctx.db.findById('employees', balance.employeeId);
          ctx.audit({
            action: 'LEAVE_BALANCE_ADJUSTED',
            entityType: 'LEAVE_BALANCE',
            entityId: balance.id,
            entityLabel: `${employee?.fullName ?? balance.employeeId} · ${balance.leaveType.name} ${String(balance.leaveYear)}`,
            before: balance,
            after,
          });
          return after;
        }),
      );
    },

    preview(input) {
      const actor = ctx.requirePermission('leave:apply');
      const employee = requireEmployee(actor);
      const { type, count, assessment } = assessFor(ctx, employee, input);
      return Promise.resolve({
        leaveType: toLeaveTypeRef(type),
        days: assessment.days,
        breakdown: count.breakdown,
        requiresBalance: type.requiresBalance,
        balanceBefore: assessment.balanceBefore,
        balanceAfter: assessment.balanceAfter,
        warnings: assessment.warnings,
        canSubmit: assessment.canSubmit,
      });
    },

    apply(input) {
      const actor = ctx.requirePermission('leave:apply');
      const employee = requireEmployee(actor);
      const reason = input.reason.trim();
      if (reason === '') throw mockErrors.validation('reason', 'Tell your approver why.');
      return Promise.resolve(
        ctx.transaction(() => {
          const { type, policy, year, count, assessment } = assessFor(ctx, employee, input);
          assertCanSubmit(assessment);
          const id = asLeaveRequestId(ctx.ids.next('lr'));
          const now = ctx.clock.nowIso();
          const workflow = submit(
            { steps: ctx.db.data.settings.approvalPolicy.steps },
            { userId: actor.user.id, employeeId: employee.id },
            workflowManagerOf(ctx, employee),
          );
          const request: LeaveRequest = {
            id,
            employee: {
              id: employee.id,
              employeeCode: employee.employeeCode,
              fullName: employee.fullName,
              avatarUrl: employee.avatarUrl,
            },
            leaveType: toLeaveTypeRef(type),
            startDate: input.startDate,
            endDate: input.endDate,
            startSession: input.startSession,
            endSession: input.endSession,
            totalDays: count.days,
            reason,
            status: workflow.status,
            currentStep: workflow.currentStep,
            approvalSteps: toApprovalSteps(ctx, id, workflow.steps),
            submittedAt: now,
            decidedAt: null,
            cancelledAt: null,
            cancellationReason: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          };
          const balance = ensureBalance(ctx, employee.id, type, year);
          writeBalanceChange(
            ctx,
            balance,
            reserve(balance, count.days, {
              requiresBalance: type.requiresBalance,
              allowNegative: policy?.allowNegativeBalance ?? false,
              leaveRequestId: id,
            }),
            actorRefFromActor(actor),
          );
          const stored = ctx.db.insert('leaveRequests', request);
          ctx.audit({
            action: 'LEAVE_APPLIED',
            entityType: 'LEAVE_REQUEST',
            entityId: id,
            entityLabel: `${employee.fullName} · ${describeRequest(stored)}`,
            after: stored,
          });
          const what = describeRequest(stored);
          ctx.notify([actor.user.id], {
            type: 'LEAVE_SUBMITTED',
            title: 'Leave request submitted',
            body: `Your ${what} is waiting for approval.`,
            link: link(stored),
          });
          ctx.notify(nextApproverIds(ctx, stored, [actor.user.id]), {
            type: 'LEAVE_APPROVAL_REQUIRED',
            title: `${employee.fullName} requested leave`,
            body: `${what}. Reason: ${reason}`,
            link: link(stored),
          });
          return stored;
        }),
      );
    },

    cancel(id, input) {
      const actor = ctx.requireActor();
      const request = visibleRequest(id);
      const isApplicant = request.employee.id === actor.employee?.id;
      if (isApplicant) ctx.requirePermission('leave:cancel:self');
      const reason = input.reason?.trim() ? input.reason.trim() : null;
      return Promise.resolve(
        ctx.transaction(() => {
          const employee = ctx.db.findById('employees', request.employee.id) ?? null;
          const t = cancelWorkflow(toWorkflow(ctx, request), workflowActor(actor), {
            at: ctx.clock.nowIso(),
            today: todayFor(ctx, employee),
            startDate: request.startDate,
          });
          const after = saveTransition(request, t, input.version, {
            cancelledAt: ctx.clock.nowIso(),
            cancellationReason: reason,
          });
          applyBalanceAction(request, t.balanceAction, actor, reason);
          ctx.audit({
            action: 'LEAVE_CANCELLED',
            entityType: 'LEAVE_REQUEST',
            entityId: request.id,
            entityLabel: `${request.employee.fullName} · ${describeRequest(request)}`,
            before: request,
            after,
            override: t.override,
          });
          const what = describeRequest(request);
          const applicant = userIdOfEmployee(ctx, request.employee.id);
          // Whoever was waiting to decide (or already decided) hears about it.
          const approvers = request.approvalSteps.flatMap((s) =>
            s.status === 'PENDING' || s.status === 'APPROVED'
              ? s.actedBy
                ? [s.actedBy.userId]
                : s.assignedApprover
                  ? [s.assignedApprover.userId]
                  : []
              : [],
          );
          ctx.notify(
            approvers.filter((u) => u !== actor.user.id),
            {
              type: 'LEAVE_CANCELLED',
              title: `${request.employee.fullName} cancelled leave`,
              body: `${what} was cancelled.`,
              link: link(request),
            },
          );
          if (applicant !== actor.user.id) {
            ctx.notify([applicant], {
              type: 'LEAVE_CANCELLED',
              title: 'Your leave was cancelled',
              body: `${actorRefFromActor(actor).name} cancelled your ${what}.${reason ? ` Reason: ${reason}` : ''}`,
              link: link(request),
            });
          }
          return after;
        }),
      );
    },

    myRequests(query) {
      const actor = ctx.requirePermission('leave:read:self');
      const employeeId = actor.employee?.id;
      const rows = employeeId
        ? ctx.db.query('leaveRequests', (r) => r.employee.id === employeeId)
        : [];
      return Promise.resolve(listLeaveRequests(rows, query));
    },

    employeeRequests(employeeId, query) {
      ctx.requireVisible(employeeId, READ_LEAVE);
      return Promise.resolve(
        listLeaveRequests(
          ctx.db.query('leaveRequests', (r) => r.employee.id === employeeId),
          query,
        ),
      );
    },

    get(id) {
      return Promise.resolve(visibleRequest(id));
    },

    calendar(query) {
      const actor = ctx.requireActor();
      if (query.to < query.from) {
        throw mockErrors.validation('to', 'The end of the range is before its start.');
      }
      if (epochDay(query.to) - epochDay(query.from) > MAX_CALENDAR_DAYS) {
        throw mockErrors.validation('to', 'Ask for at most about a year at a time.');
      }
      let owners: ((id: EmployeeId) => boolean) | null;
      if (query.scope === 'org') {
        ctx.requirePermission('leave:read:any');
        owners = null;
      } else if (query.scope === 'team') {
        ctx.requirePermission('leave:read:team');
        const team = ctx.teamMemberIds();
        const self = actor.employee?.id;
        owners = (id) => id === self || team.has(id);
      } else {
        ctx.requirePermission('leave:read:self');
        const self = actor.employee?.id;
        owners = (id) => id === self;
      }
      const includePending = query.includePending ?? true;
      const employees = ctx.db.data.employees;
      const departmentOf = new Map(employees.map((e) => [e.id, e.department?.id ?? null]));
      const entries = ctx.db
        .query(
          'leaveRequests',
          (r) =>
            (r.status === LeaveStatus.APPROVED ||
              (includePending && r.status === LeaveStatus.PENDING)) &&
            overlapsDates(r, query.from, query.to) &&
            (owners === null || owners(r.employee.id)) &&
            (query.departmentId === undefined ||
              departmentOf.get(r.employee.id) === query.departmentId) &&
            (query.leaveTypeId === undefined || r.leaveType.id === query.leaveTypeId),
        )
        .sort((a, b) =>
          a.startDate !== b.startDate
            ? a.startDate < b.startDate
              ? -1
              : 1
            : a.employee.fullName.localeCompare(b.employee.fullName),
        )
        .map(toCalendarEntry);
      const holidays = ctx.db
        .query('holidays', (h) => h.date >= query.from && h.date <= query.to)
        .sort((a, b) => (a.date < b.date ? -1 : 1));
      const view: LeaveCalendarView = { from: query.from, to: query.to, entries, holidays };
      return Promise.resolve(view);
    },

    approve(id, input) {
      return Promise.resolve(decide(id, 'approve', input));
    },

    reject(id, input) {
      return Promise.resolve(decide(id, 'reject', input));
    },
  };
}
