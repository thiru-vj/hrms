import type { AppError, CheckInOutInput } from '@hrms/data-access';
import type { AttendanceRecord } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { dashboardKeys } from '../dashboards/keys';
import { attendanceKeys } from './keys';

/**
 * Check-in / check-out refresh everything attendance shows (card, calendar, summary, boards)
 * and the dashboards that summarize it.
 */
const invalidateAttendance = ({ mode }: { mode: Parameters<typeof attendanceKeys.all>[0] }) => [
  attendanceKeys.all(mode),
  dashboardKeys.all(mode),
];

/** `POST /attendance/check-in`. Second check-in → `DUPLICATE_CHECK_IN`. */
export function useCheckIn(): UseMutationResult<
  AttendanceRecord,
  AppError,
  CheckInOutInput | undefined
> {
  return useAppMutation({
    mutationFn: (services, input: CheckInOutInput | undefined) =>
      services.attendance.checkIn(input),
    invalidate: invalidateAttendance,
  });
}

/** `POST /attendance/check-out`. → `NOT_CHECKED_IN` / `ALREADY_CHECKED_OUT`. */
export function useCheckOut(): UseMutationResult<
  AttendanceRecord,
  AppError,
  CheckInOutInput | undefined
> {
  return useAppMutation({
    mutationFn: (services, input: CheckInOutInput | undefined) =>
      services.attendance.checkOut(input),
    invalidate: invalidateAttendance,
  });
}
