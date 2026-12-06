import type {
  ApprovalContext,
  ApproverType,
  EmployeeId,
  IsoDate,
  LeaveRequest,
  LeaveRequestId,
  LeaveTypeId,
} from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';

export type ApprovalSortField = 'submittedAt' | 'startDate' | 'totalDays' | 'employeeName';

/** `GET /approvals/leave?status=PENDING`: requests whose current step the caller may decide. */
export interface ApprovalQueueQuery extends ListQuery<ApprovalSortField> {
  q?: string;
  leaveTypeId?: LeaveTypeId;
  employeeId?: EmployeeId;
  /** Only manager steps or only admin steps. */
  step?: ApproverType;
}

/** Requests the caller has decided (approved or rejected a step of). */
export interface ApprovalHistoryQuery extends ListQuery<ApprovalSortField> {
  q?: string;
  decision?: 'APPROVED' | 'REJECTED';
  from?: IsoDate;
  to?: IsoDate;
}

/** Approval queue (`leave:approve`). Decisions go through `LeaveService.approve/reject`. */
export interface ApprovalService {
  pending(query: ApprovalQueueQuery): Promise<Page<LeaveRequest>>;
  /** Length of the queue (badge, dashboard KPI). Must equal `pending({}).page.totalElements`. */
  pendingCount(): Promise<number>;
  history(query: ApprovalHistoryQuery): Promise<Page<LeaveRequest>>;
  /** Detail panel: request + applicant balance + team overlap + whether the caller can act. */
  context(requestId: LeaveRequestId): Promise<ApprovalContext>;
}
