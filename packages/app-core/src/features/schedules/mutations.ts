import type {
  AppError,
  AssignScheduleInput,
  CreateScheduleInput,
  UpdateScheduleInput,
} from '@hrms/data-access';
import type {
  DataMode,
  EmployeeId,
  ScheduleAssignment,
  WorkSchedule,
  WorkScheduleId,
} from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { attendanceKeys } from '../attendance/keys';
import { employeeKeys } from '../employees/keys';
import { settingsKeys } from '../settings/keys';
import { scheduleKeys } from './keys';

/**
 * Schedules feed attendance evaluation, employee profiles (`workSchedule`) and the company
 * settings (`defaultScheduleId`).
 */
const afterScheduleChange = ({ mode }: { mode: DataMode }) => [
  scheduleKeys.all(mode),
  employeeKeys.all(mode),
  settingsKeys.all(mode),
  attendanceKeys.all(mode),
];

export function useCreateSchedule(): UseMutationResult<
  WorkSchedule,
  AppError,
  CreateScheduleInput
> {
  return useAppMutation({
    mutationFn: (services, input: CreateScheduleInput) => services.schedules.create(input),
    invalidate: afterScheduleChange,
  });
}

export interface UpdateScheduleVariables {
  id: WorkScheduleId;
  input: UpdateScheduleInput;
}

export function useUpdateSchedule(): UseMutationResult<
  WorkSchedule,
  AppError,
  UpdateScheduleVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: UpdateScheduleVariables) =>
      services.schedules.update(id, input),
    invalidate: afterScheduleChange,
  });
}

export interface AssignScheduleVariables {
  employeeId: EmployeeId;
  input: AssignScheduleInput;
}

export function useAssignSchedule(): UseMutationResult<
  ScheduleAssignment,
  AppError,
  AssignScheduleVariables
> {
  return useAppMutation({
    mutationFn: (services, { employeeId, input }: AssignScheduleVariables) =>
      services.schedules.assign(employeeId, input),
    invalidate: afterScheduleChange,
  });
}
