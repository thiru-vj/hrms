import type { AppError, HolidayListQuery } from '@hrms/data-access';
import type { Holiday, HolidayId, IsoDate } from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { holidayKeys } from './keys';

/** Every holiday of a calendar year, sorted by date (not paged). */
export function useHolidays(query: HolidayListQuery): UseQueryResult<Holiday[], AppError> {
  return useAppQuery({
    queryKey: (mode) => holidayKeys.list(mode, query),
    queryFn: (services) => services.holidays.list(query),
    placeholderData: keepPreviousData,
  });
}

/** Holidays inside an inclusive date range (calendars, dashboards, leave previews). */
export function useHolidayRange(
  from: IsoDate | null | undefined,
  to: IsoDate | null | undefined,
): UseQueryResult<Holiday[], AppError> {
  return useAppQuery({
    queryKey: (mode) => holidayKeys.range(mode, from ?? '', to ?? ''),
    queryFn: (services) =>
      from && to
        ? services.holidays.range(from, to)
        : Promise.reject(new Error('from and to are required')),
    enabled: Boolean(from && to),
  });
}

export function useHoliday(id: HolidayId | null | undefined): UseQueryResult<Holiday, AppError> {
  return useAppQuery({
    queryKey: (mode) => holidayKeys.detail(mode, id ?? ''),
    queryFn: (services) =>
      id ? services.holidays.get(id) : Promise.reject(new Error('id is required')),
    enabled: Boolean(id),
  });
}
