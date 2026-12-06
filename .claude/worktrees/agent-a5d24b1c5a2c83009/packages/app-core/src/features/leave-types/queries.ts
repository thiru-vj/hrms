import type { AppError } from '@hrms/data-access';
import type { LeaveType, LeaveTypeId, RecordStatus } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { leaveTypeKeys } from './keys';

/** Every leave type, including inactive ones (`leave:policy:manage`; Settings, B27). */
export function useAllLeaveTypes(
  filter: { status?: RecordStatus } = {},
): UseQueryResult<LeaveType[], AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveTypeKeys.adminList(mode, filter),
    queryFn: (services) => services.leaveTypes.list(filter),
  });
}

/** One leave type (`leave:policy:manage`). */
export function useLeaveTypeDetail(id: LeaveTypeId | null): UseQueryResult<LeaveType, AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveTypeKeys.detail(mode, id ?? ''),
    queryFn: (services) => services.leaveTypes.get(enabledArg(id)),
    enabled: id !== null,
  });
}

/** The argument of a query that only runs when it is non-null (see enabled). */
function enabledArg<T>(value: T | null): T {
  if (value === null) throw new Error('Query ran while disabled.');
  return value;
}
