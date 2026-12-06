import type {
  ApprovalHistoryQuery,
  ApprovalQueueQuery,
  ApprovalService,
  ApprovalSortField,
  SortAccessors,
} from '@hrms/data-access';
import { LeaveStatus, approvalRight, findOverlappingLeave } from '@hrms/domain';
import type { ApprovalContext, LeaveRequest } from '@hrms/domain';
import { instantToZonedDate } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import type { Actor } from '../engine/actor';
import { mockErrors } from '../engine/errors';
import { eq, listItems } from '../engine/query';
import {
  balanceOfRequest,
  matchesLeaveSearch,
  toCalendarEntry,
  toWorkflow,
  workflowActor,
} from './leave.shared';

const ACCESSORS = {
  submittedAt: (r: LeaveRequest) => r.submittedAt,
  startDate: (r: LeaveRequest) => r.startDate,
  totalDays: (r: LeaveRequest) => r.totalDays,
  employeeName: (r: LeaveRequest) => r.employee.fullName,
} satisfies SortAccessors<LeaveRequest, ApprovalSortField>;

/**
 * `approvals` in demo mode (B21). The queue holds the PENDING requests whose current step
 * the caller is the intended approver of: the assigned reporting manager, or any admin for
 * an ORG_ADMIN step. Admins can still override a manager step from the request itself
 * (`context().isOverride`), but those requests stay in the manager's queue, not the admin's.
 * Decisions go through `leave.approve / reject`.
 */
export function createApprovalService(ctx: MockContext): ApprovalService {
  const isMyStep = (request: LeaveRequest, actor: Actor): boolean => {
    if (request.status !== LeaveStatus.PENDING) return false;
    const right = approvalRight(toWorkflow(ctx, request), workflowActor(actor));
    return right.allowed && !right.override;
  };

  const queue = (actor: Actor, query: ApprovalQueueQuery) =>
    listItems(
      ctx.db.query('leaveRequests', (r) => isMyStep(r, actor)),
      query,
      {
        filters: [
          query.q ? (r) => matchesLeaveSearch(r, query.q) : null,
          eq((r) => r.leaveType.id, query.leaveTypeId),
          eq((r) => r.employee.id, query.employeeId),
          query.step
            ? (r) =>
                r.approvalSteps.find((s) => s.stepOrder === r.currentStep)?.approverType ===
                query.step
            : null,
        ],
        accessors: ACCESSORS,
        defaultSort: [{ field: 'submittedAt', direction: 'asc' }],
      },
    );

  return {
    pending(query) {
      const actor = ctx.requirePermission('leave:approve');
      return Promise.resolve(queue(actor, query));
    },

    pendingCount() {
      const actor = ctx.requirePermission('leave:approve');
      return Promise.resolve(ctx.db.query('leaveRequests', (r) => isMyStep(r, actor)).length);
    },

    history(query: ApprovalHistoryQuery) {
      const actor = ctx.requirePermission('leave:approve');
      const zone = ctx.clock.timeZone;
      const myDecision = (r: LeaveRequest) =>
        r.approvalSteps.find(
          (s) =>
            s.actedBy?.userId === actor.user.id &&
            (s.status === 'APPROVED' || s.status === 'REJECTED'),
        );
      const decidedOn = (r: LeaveRequest) => {
        const at = myDecision(r)?.actedAt;
        return at ? instantToZonedDate(at, zone) : null;
      };
      return Promise.resolve(
        listItems(
          ctx.db.query('leaveRequests', (r) => myDecision(r) !== undefined),
          query,
          {
            filters: [
              query.q ? (r) => matchesLeaveSearch(r, query.q) : null,
              eq((r) => myDecision(r)?.status, query.decision),
              query.from ? (r) => (decidedOn(r) ?? '') >= (query.from ?? '') : null,
              query.to ? (r) => (decidedOn(r) ?? '') <= (query.to ?? '') : null,
            ],
            accessors: ACCESSORS,
            defaultSort: [{ field: 'submittedAt', direction: 'desc' }],
          },
        ),
      );
    },

    context(requestId) {
      const actor = ctx.requirePermission('leave:approve');
      const request = ctx.db.findById('leaveRequests', requestId);
      if (!request) throw mockErrors.notFound({ requestId });
      ctx.requireVisible(request.employee.id, {
        teamPerm: 'leave:approve',
        anyPerm: 'leave:read:any',
      });
      const applicant = ctx.db.findById('employees', request.employee.id);
      const managerId = applicant?.manager?.id ?? null;
      // "Team" = the applicant's peers under the same manager, plus the manager.
      const teamIds = new Set(
        managerId === null
          ? []
          : [
              managerId,
              ...ctx.db.query('employees', (e) => e.manager?.id === managerId).map((e) => e.id),
            ],
      );
      teamIds.delete(request.employee.id);
      const teamOverlaps = ctx.db
        .query(
          'leaveRequests',
          (r) => teamIds.has(r.employee.id) && findOverlappingLeave(request, [r]) !== null,
        )
        .sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0))
        .map(toCalendarEntry);
      const right =
        request.status === LeaveStatus.PENDING
          ? approvalRight(toWorkflow(ctx, request), workflowActor(actor))
          : null;
      const view: ApprovalContext = {
        request,
        balance: balanceOfRequest(ctx, request),
        teamOverlaps,
        canAct: right?.allowed ?? false,
        isOverride: right?.allowed === true && right.override,
      };
      return Promise.resolve(view);
    },
  };
}
