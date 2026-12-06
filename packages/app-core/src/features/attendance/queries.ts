import type {
  AppError,
  AttendanceBoard,
  DateRange,
  OrganizationAttendanceQuery,
  TeamAttendanceQuery,
} from '@hrms/data-access';
import type {
  AttendanceDay,
  EmployeeId,
  IsoMonth,
  MonthAttendanceSummary,
  TodayAttendance,
} from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { ATTENDANCE_SELF_KEY, attendanceKeys } from './keys';

/** `attendance.today()`: the check-in card. */
export function useTodayAttendance(): UseQueryResult<TodayAttendance, AppError> {
  return useAppQuery({
    queryKey: attendanceKeys.today,
    queryFn: (services) => services.attendance.today(),
  });
}

/** The caller's days in `range` (month calendar + history table). */
export function useMyAttendanceHistory(
  range: DateRange,
): UseQueryResult<AttendanceDay[], AppError> {
  return useAppQuery({
    queryKey: (mode) => attendanceKeys.history(mode, ATTENDANCE_SELF_KEY, range),
    queryFn: (services) => services.attendance.myHistory(range),
    placeholderData: keepPreviousData,
  });
}

/** The caller's month counts. */
export function useMyMonthSummary(
  month: IsoMonth,
): UseQueryResult<MonthAttendanceSummary, AppError> {
  return useAppQuery({
    queryKey: (mode) => attendanceKeys.monthSummary(mode, ATTENDANCE_SELF_KEY, month),
    queryFn: (services) => services.attendance.monthSummary(month),
    placeholderData: keepPreviousData,
  });
}

/** Another employee's days (manager: team; admin: anyone). */
export function useEmployeeAttendanceHistory(
  employeeId: EmployeeId,
  range: DateRange,
  options: { enabled?: boolean } = {},
): UseQueryResult<AttendanceDay[], AppError> {
  return useAppQuery({
    queryKey: (mode) => attendanceKeys.history(mode, employeeId, range),
    queryFn: (services) => services.attendance.employeeHistory(employeeId, range),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** Another employee's month counts. */
export function useEmployeeMonthSummary(
  employeeId: EmployeeId,
  month: IsoMonth,
  options: { enabled?: boolean } = {},
): UseQueryResult<MonthAttendanceSummary, AppError> {
  return useAppQuery({
    queryKey: (mode) => attendanceKeys.monthSummary(mode, employeeId, month),
    queryFn: (services) => services.attendance.employeeMonthSummary(employeeId, month),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** `/attendance/team`: the caller's direct reports on a date. */
export function useTeamAttendance(
  query: TeamAttendanceQuery,
  options: { enabled?: boolean } = {},
): UseQueryResult<AttendanceBoard, AppError> {
  return useAppQuery({
    queryKey: (mode) => attendanceKeys.board(mode, 'team', query),
    queryFn: (services) => services.attendance.team(query),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** `/attendance/organization`: everyone on a date (admin). */
export function useOrganizationAttendance(
  query: OrganizationAttendanceQuery,
  options: { enabled?: boolean } = {},
): UseQueryResult<AttendanceBoard, AppError> {
  return useAppQuery({
    queryKey: (mode) => attendanceKeys.board(mode, 'org', query),
    queryFn: (services) => services.attendance.organization(query),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}
