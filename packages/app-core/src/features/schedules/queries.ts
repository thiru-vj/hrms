import type { AppError } from '@hrms/data-access';
import type { EmployeeId, ScheduleAssignment, WorkSchedule, WorkScheduleId } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { scheduleKeys } from './keys';

/** Every work schedule (default first), not paged. */
export function useSchedules(): UseQueryResult<WorkSchedule[], AppError> {
  return useAppQuery({
    queryKey: (mode) => scheduleKeys.list(mode, 'all'),
    queryFn: (services) => services.schedules.list(),
  });
}

export function useSchedule(
  id: WorkScheduleId | null | undefined,
): UseQueryResult<WorkSchedule, AppError> {
  return useAppQuery({
    queryKey: (mode) => scheduleKeys.detail(mode, id ?? ''),
    queryFn: (services) =>
      id ? services.schedules.get(id) : Promise.reject(new Error('id is required')),
    enabled: Boolean(id),
  });
}

/** Schedule history of an employee, newest first (self, manager or admin). */
export function useScheduleAssignments(
  employeeId: EmployeeId | null | undefined,
): UseQueryResult<ScheduleAssignment[], AppError> {
  return useAppQuery({
    queryKey: (mode) => scheduleKeys.assignments(mode, employeeId ?? ''),
    queryFn: (services) =>
      employeeId
        ? services.schedules.assignments(employeeId)
        : Promise.reject(new Error('employeeId is required')),
    enabled: Boolean(employeeId),
  });
}
