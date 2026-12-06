import type { AppError, CreateHolidayInput, UpdateHolidayInput } from '@hrms/data-access';
import type { DataMode, Holiday, HolidayId } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import type { NoResult } from '../../query/hooks';
import { useAppMutation } from '../../query/hooks';
import { attendanceKeys } from '../attendance/keys';
import { dashboardKeys } from '../dashboards/keys';
import { leaveKeys } from '../leave/keys';
import { notificationKeys } from '../notifications/keys';
import { holidayKeys } from './keys';

/**
 * Holidays change leave day counts (B20 preview, balances), attendance evaluation and the
 * dashboards; creating one also sends an announcement.
 */
const afterHolidayChange = ({ mode }: { mode: DataMode }) => [
  holidayKeys.all(mode),
  leaveKeys.all(mode),
  attendanceKeys.all(mode),
  dashboardKeys.all(mode),
  notificationKeys.all(mode),
];

export function useCreateHoliday(): UseMutationResult<Holiday, AppError, CreateHolidayInput> {
  return useAppMutation({
    mutationFn: (services, input: CreateHolidayInput) => services.holidays.create(input),
    invalidate: afterHolidayChange,
  });
}

export interface UpdateHolidayVariables {
  id: HolidayId;
  input: UpdateHolidayInput;
}

export function useUpdateHoliday(): UseMutationResult<Holiday, AppError, UpdateHolidayVariables> {
  return useAppMutation({
    mutationFn: (services, { id, input }: UpdateHolidayVariables) =>
      services.holidays.update(id, input),
    invalidate: afterHolidayChange,
  });
}

export function useDeleteHoliday(): UseMutationResult<NoResult, AppError, HolidayId> {
  return useAppMutation({
    mutationFn: (services, id: HolidayId) => services.holidays.delete(id),
    invalidate: afterHolidayChange,
  });
}
