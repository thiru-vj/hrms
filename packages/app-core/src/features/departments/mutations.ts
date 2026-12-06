import type {
  AppError,
  AssignHeadInput,
  CreateDepartmentInput,
  UpdateDepartmentInput,
  VersionInput,
} from '@hrms/data-access';
import type { DataMode, Department, DepartmentId } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { dashboardKeys } from '../dashboards/keys';
import { employeeKeys } from '../employees/keys';
import { departmentKeys } from './keys';

/** Department changes show up in employee rows (renames) and dashboards (headcount). */
const afterDepartmentChange = ({ mode }: { mode: DataMode }) => [
  departmentKeys.all(mode),
  employeeKeys.all(mode),
  dashboardKeys.all(mode),
];

export function useCreateDepartment(): UseMutationResult<
  Department,
  AppError,
  CreateDepartmentInput
> {
  return useAppMutation({
    mutationFn: (services, input: CreateDepartmentInput) => services.departments.create(input),
    invalidate: afterDepartmentChange,
  });
}

export interface UpdateDepartmentVariables {
  id: DepartmentId;
  input: UpdateDepartmentInput;
}

export function useUpdateDepartment(): UseMutationResult<
  Department,
  AppError,
  UpdateDepartmentVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: UpdateDepartmentVariables) =>
      services.departments.update(id, input),
    invalidate: afterDepartmentChange,
  });
}

export interface DepartmentStatusVariables {
  id: DepartmentId;
  input: VersionInput;
}

/** Refused with `DEPARTMENT_HAS_ACTIVE_MEMBERS` while members or sub-departments are active. */
export function useDeactivateDepartment(): UseMutationResult<
  Department,
  AppError,
  DepartmentStatusVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: DepartmentStatusVariables) =>
      services.departments.deactivate(id, input),
    invalidate: afterDepartmentChange,
  });
}

export function useActivateDepartment(): UseMutationResult<
  Department,
  AppError,
  DepartmentStatusVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: DepartmentStatusVariables) =>
      services.departments.activate(id, input),
    invalidate: afterDepartmentChange,
  });
}

export interface AssignDepartmentHeadVariables {
  id: DepartmentId;
  input: AssignHeadInput;
}

export function useAssignDepartmentHead(): UseMutationResult<
  Department,
  AppError,
  AssignDepartmentHeadVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: AssignDepartmentHeadVariables) =>
      services.departments.assignHead(id, input),
    invalidate: ({ mode }) => [departmentKeys.all(mode)],
  });
}
