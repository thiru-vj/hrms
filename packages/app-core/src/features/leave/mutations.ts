import type {
  AdjustBalanceInput,
  AppError,
  ApproveLeaveInput,
  CancelLeaveInput,
  LeaveApplicationInput,
  RejectLeaveInput,
} from '@hrms/data-access';
import type {
  DataMode,
  LeaveBalance,
  LeaveBalanceId,
  LeaveRequest,
  LeaveRequestId,
} from '@hrms/domain';
import type { QueryKey, UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { approvalKeys } from '../approvals/keys';
import { auditKeys } from '../audit/keys';
import { dashboardKeys } from '../dashboards/keys';
import { notificationKeys } from '../notifications/keys';
import { leaveKeys } from './keys';

/**
 * What a leave state change touches: every leave query (balances, requests, calendar,
 * detail), the approval queue, dashboards, notifications and the audit trail.
 */
export function leaveChangeKeys(mode: DataMode): readonly QueryKey[] {
  return [
    leaveKeys.all(mode),
    approvalKeys.all(mode),
    dashboardKeys.all(mode),
    notificationKeys.all(mode),
    auditKeys.all(mode),
  ];
}

/** Apply for leave (reserves the days). */
export function useApplyLeave(): UseMutationResult<LeaveRequest, AppError, LeaveApplicationInput> {
  return useAppMutation({
    mutationFn: (services, input: LeaveApplicationInput) => services.leave.apply(input),
    invalidate: ({ mode }) => leaveChangeKeys(mode),
  });
}

export interface CancelLeaveVariables {
  id: LeaveRequestId;
  input: CancelLeaveInput;
}

/** Cancel a pending (releases) or approved, not yet started (restores) request. */
export function useCancelLeave(): UseMutationResult<LeaveRequest, AppError, CancelLeaveVariables> {
  return useAppMutation({
    mutationFn: (services, { id, input }: CancelLeaveVariables) => services.leave.cancel(id, input),
    invalidate: ({ mode }) => leaveChangeKeys(mode),
  });
}

export interface ApproveLeaveVariables {
  id: LeaveRequestId;
  input: ApproveLeaveInput;
}

/** Approve the current step; the final step deducts the days. */
export function useApproveLeave(): UseMutationResult<
  LeaveRequest,
  AppError,
  ApproveLeaveVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: ApproveLeaveVariables) =>
      services.leave.approve(id, input),
    invalidate: ({ mode }) => leaveChangeKeys(mode),
  });
}

export interface RejectLeaveVariables {
  id: LeaveRequestId;
  input: RejectLeaveInput;
}

/** Reject at the current step (comment required); releases the days. */
export function useRejectLeave(): UseMutationResult<LeaveRequest, AppError, RejectLeaveVariables> {
  return useAppMutation({
    mutationFn: (services, { id, input }: RejectLeaveVariables) => services.leave.reject(id, input),
    invalidate: ({ mode }) => leaveChangeKeys(mode),
  });
}

export interface AdjustLeaveBalanceVariables {
  balanceId: LeaveBalanceId;
  input: AdjustBalanceInput;
}

/** Manual balance correction (`leave:balance:adjust`). */
export function useAdjustLeaveBalance(): UseMutationResult<
  LeaveBalance,
  AppError,
  AdjustLeaveBalanceVariables
> {
  return useAppMutation({
    mutationFn: (services, { balanceId, input }: AdjustLeaveBalanceVariables) =>
      services.leave.adjustBalance(balanceId, input),
    invalidate: ({ mode }) => [leaveKeys.all(mode), dashboardKeys.all(mode), auditKeys.all(mode)],
  });
}
