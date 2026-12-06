import type {
  AppError,
  LeaveCalendarQuery,
  LeavePreviewInput,
  LeaveRequestListQuery,
  Page,
} from '@hrms/data-access';
import type {
  EmployeeId,
  LeaveBalance,
  LeaveBalanceId,
  LeaveBalanceTransaction,
  LeaveCalendarView,
  LeavePreview,
  LeaveRequest,
  LeaveRequestId,
  LeaveType,
} from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { LEAVE_SELF_KEY, leaveKeys } from './keys';

/** Active leave types the user can apply for. */
export function useLeaveTypes(): UseQueryResult<LeaveType[], AppError> {
  return useAppQuery({
    queryKey: leaveKeys.types,
    queryFn: (services) => services.leave.types(),
    staleTime: 5 * 60_000,
  });
}

/** The signed-in user's balances for a leave year (default: the current one). */
export function useMyLeaveBalances(year?: number): UseQueryResult<LeaveBalance[], AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.balances(mode, LEAVE_SELF_KEY, year),
    queryFn: (services) => services.leave.myBalances(year),
  });
}

/** Another employee's balances (manager: team; admin: anyone). */
export function useEmployeeLeaveBalances(
  employeeId: EmployeeId | null,
  year?: number,
): UseQueryResult<LeaveBalance[], AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.balances(mode, employeeId ?? '', year),
    queryFn: (services) => services.leave.employeeBalances(enabledArg(employeeId), year),
    enabled: employeeId !== null,
  });
}

/** Ledger rows of one balance, oldest first. */
export function useLeaveBalanceLedger(
  balanceId: LeaveBalanceId | null,
): UseQueryResult<LeaveBalanceTransaction[], AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.ledger(mode, balanceId ?? ''),
    queryFn: (services) => services.leave.balanceLedger(enabledArg(balanceId)),
    enabled: balanceId !== null,
  });
}

/**
 * Live preview of an application (day count, balance impact, warnings). Pass `null` while
 * the form is incomplete; the previous preview stays visible while the next one loads.
 */
export function useLeavePreview(
  input: LeavePreviewInput | null,
): UseQueryResult<LeavePreview, AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.preview(mode, input),
    queryFn: (services) => services.leave.preview(enabledArg(input)),
    enabled: input !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
    retry: false,
  });
}

/** The signed-in user's requests (paged, sorted and filtered by the service). */
export function useMyLeaveRequests(
  params: LeaveRequestListQuery,
): UseQueryResult<Page<LeaveRequest>, AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.requests(mode, LEAVE_SELF_KEY, params),
    queryFn: (services) => services.leave.myRequests(params),
    placeholderData: keepPreviousData,
  });
}

/** Another employee's requests (manager: team; admin: anyone). */
export function useEmployeeLeaveRequests(
  employeeId: EmployeeId | null,
  params: LeaveRequestListQuery,
): UseQueryResult<Page<LeaveRequest>, AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.requests(mode, employeeId ?? '', params),
    queryFn: (services) => services.leave.employeeRequests(enabledArg(employeeId), params),
    enabled: employeeId !== null,
    placeholderData: keepPreviousData,
  });
}

/** One request (invisible requests are `not_found`). */
export function useLeaveRequest(id: LeaveRequestId | null): UseQueryResult<LeaveRequest, AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.detail(mode, id ?? ''),
    queryFn: (services) => services.leave.get(enabledArg(id)),
    enabled: id !== null,
  });
}

/** Leave calendar entries + holidays for a date window and scope. */
export function useLeaveCalendar(
  query: LeaveCalendarQuery,
): UseQueryResult<LeaveCalendarView, AppError> {
  return useAppQuery({
    queryKey: (mode) => leaveKeys.calendar(mode, query),
    queryFn: (services) => services.leave.calendar(query),
    placeholderData: keepPreviousData,
  });
}

/** The argument of a query that only runs when it is non-null (see enabled). */
function enabledArg<T>(value: T | null): T {
  if (value === null) throw new Error('Query ran while disabled.');
  return value;
}
