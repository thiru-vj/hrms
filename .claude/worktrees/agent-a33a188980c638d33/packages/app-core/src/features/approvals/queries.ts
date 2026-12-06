import type { AppError, ApprovalHistoryQuery, ApprovalQueueQuery, Page } from '@hrms/data-access';
import type { ApprovalContext, LeaveRequest, LeaveRequestId } from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { approvalKeys } from './keys';

/** Requests whose current step the caller decides (`leave:approve`). */
export function useApprovalQueue(
  params: ApprovalQueueQuery,
): UseQueryResult<Page<LeaveRequest>, AppError> {
  return useAppQuery({
    queryKey: (mode) => approvalKeys.pending(mode, params),
    queryFn: (services) => services.approvals.pending(params),
    placeholderData: keepPreviousData,
  });
}

/**
 * Length of the approval queue (badges, dashboard KPI). Pass `enabled: false` for users
 * without `leave:approve` (the service would answer `forbidden`).
 */
export function usePendingApprovalCount(
  options: { enabled?: boolean } = {},
): UseQueryResult<number, AppError> {
  return useAppQuery({
    queryKey: approvalKeys.pendingCount,
    queryFn: (services) => services.approvals.pendingCount(),
    enabled: options.enabled ?? true,
  });
}

/** Requests the caller has decided. */
export function useApprovalHistory(
  params: ApprovalHistoryQuery,
): UseQueryResult<Page<LeaveRequest>, AppError> {
  return useAppQuery({
    queryKey: (mode) => approvalKeys.history(mode, params),
    queryFn: (services) => services.approvals.history(params),
    placeholderData: keepPreviousData,
  });
}

/** Detail panel: request + applicant balance + team overlap + whether the caller can act. */
export function useApprovalContext(
  requestId: LeaveRequestId | null,
): UseQueryResult<ApprovalContext, AppError> {
  return useAppQuery({
    queryKey: (mode) => approvalKeys.context(mode, requestId ?? ''),
    queryFn: (services) => services.approvals.context(enabledArg(requestId)),
    enabled: requestId !== null,
  });
}

/** The argument of a query that only runs when it is non-null (see enabled). */
function enabledArg<T>(value: T | null): T {
  if (value === null) throw new Error('Query ran while disabled.');
  return value;
}
