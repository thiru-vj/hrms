import type {
  DepartmentId,
  EmployeeId,
  IsoDate,
  LeaveBalance,
  LeaveBalanceId,
  LeaveBalanceTransaction,
  LeaveCalendarScope,
  LeaveCalendarView,
  LeavePreview,
  LeaveRequest,
  LeaveRequestId,
  LeaveSession,
  LeaveStatus,
  LeaveType,
  LeaveTypeId,
} from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';
import type { VersionInput } from './shared';

/** Dates + sessions + type: everything the preview needs. */
export interface LeavePreviewInput {
  leaveTypeId: LeaveTypeId;
  startDate: IsoDate;
  endDate: IsoDate;
  startSession: LeaveSession;
  endSession: LeaveSession;
}

/** `POST /leave-requests`. */
export interface LeaveApplicationInput extends LeavePreviewInput {
  reason: string;
}

export interface CancelLeaveInput extends VersionInput {
  reason: string | null;
}

export interface ApproveLeaveInput extends VersionInput {
  comment: string | null;
}

export interface RejectLeaveInput extends VersionInput {
  /** Required (doc 08 §4). */
  comment: string;
}

export interface AdjustBalanceInput extends VersionInput {
  /** Non-zero multiple of 0.5; negative removes days. */
  delta: number;
  note: string;
}

export type LeaveRequestSortField =
  'startDate' | 'submittedAt' | 'status' | 'totalDays' | 'leaveType';

export interface LeaveRequestListQuery extends ListQuery<LeaveRequestSortField> {
  status?: LeaveStatus;
  leaveTypeId?: LeaveTypeId;
  /** Requests overlapping [from, to]. */
  from?: IsoDate;
  to?: IsoDate;
}

/** `GET /leave-calendar?from&to&scope`. The scope is limited by permissions. */
export interface LeaveCalendarQuery {
  from: IsoDate;
  to: IsoDate;
  scope: LeaveCalendarScope;
  departmentId?: DepartmentId;
  leaveTypeId?: LeaveTypeId;
  /** Include PENDING requests (default `true`). */
  includePending?: boolean;
}

export interface LeaveService {
  /** `GET /leave-types`: active types the caller can apply for. */
  types(): Promise<LeaveType[]>;
  /** `GET /me/leave-balances`; `year` = leave year (default: current). */
  myBalances(year?: number): Promise<LeaveBalance[]>;
  /** `GET /employees/{id}/leave-balances`. */
  employeeBalances(employeeId: EmployeeId, year?: number): Promise<LeaveBalance[]>;
  /** Ledger rows of one balance, oldest first. */
  balanceLedger(balanceId: LeaveBalanceId): Promise<LeaveBalanceTransaction[]>;
  /** `leave:balance:adjust`. */
  adjustBalance(balanceId: LeaveBalanceId, input: AdjustBalanceInput): Promise<LeaveBalance>;
  /** `POST /leave-requests/preview`: never fails on business rules; returns warnings. */
  preview(input: LeavePreviewInput): Promise<LeavePreview>;
  /** Reserves the days. → `LEAVE_OVERLAP`, `INSUFFICIENT_LEAVE_BALANCE`, `VALIDATION_ERROR`. */
  apply(input: LeaveApplicationInput): Promise<LeaveRequest>;
  /** Releases (pending) or restores (approved, before start) the days. */
  cancel(id: LeaveRequestId, input: CancelLeaveInput): Promise<LeaveRequest>;
  /** `GET /me/leave-requests`. */
  myRequests(query: LeaveRequestListQuery): Promise<Page<LeaveRequest>>;
  /** Another employee's requests (manager: team; admin: anyone). */
  employeeRequests(
    employeeId: EmployeeId,
    query: LeaveRequestListQuery,
  ): Promise<Page<LeaveRequest>>;
  /** `GET /leave-requests/{id}`; invisible requests → `not_found`. */
  get(id: LeaveRequestId): Promise<LeaveRequest>;
  calendar(query: LeaveCalendarQuery): Promise<LeaveCalendarView>;
  /** `POST /leave-requests/{id}/approve`. Final step deducts the days. */
  approve(id: LeaveRequestId, input: ApproveLeaveInput): Promise<LeaveRequest>;
  /** `POST /leave-requests/{id}/reject`. */
  reject(id: LeaveRequestId, input: RejectLeaveInput): Promise<LeaveRequest>;
}
