import type { AppError } from '@hrms/data-access';
import type { LeavePolicy, LeavePolicyId, LeaveTypeId } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { leavePolicyKeys } from './keys';

/** Leave policies (`leave:policy:manage`; Settings, B27). */
export function useLeavePolicies(
  filter: { leaveTypeId?: LeaveTypeId } = {},
): UseQueryResult<LeavePolicy[], AppError> {
  return useAppQuery({
    queryKey: (mode) => leavePolicyKeys.adminList(mode, filter),
    queryFn: (services) => services.leavePolicies.list(filter),
  });
}

/** One leave policy (`leave:policy:manage`). */
export function useLeavePolicy(id: LeavePolicyId | null): UseQueryResult<LeavePolicy, AppError> {
  return useAppQuery({
    queryKey: (mode) => leavePolicyKeys.detail(mode, id ?? ''),
    queryFn: (services) => services.leavePolicies.get(enabledArg(id)),
    enabled: id !== null,
  });
}

/** The argument of a query that only runs when it is non-null (see enabled). */
function enabledArg<T>(value: T | null): T {
  if (value === null) throw new Error('Query ran while disabled.');
  return value;
}
