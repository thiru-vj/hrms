import type {
  AppError,
  AssignManagerInput,
  AssignRolesInput,
  CreateEmployeeInput,
  DeactivateEmployeeInput,
  UpdateEmployeeInput,
  VersionInput,
} from '@hrms/data-access';
import type { DataMode, Employee, EmployeeId } from '@hrms/domain';
import type { QueryKey, UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { meKeys } from '../me/keys';
import { employeeKeys } from './keys';

/** Any employee change may touch lists, details, teams and the signed-in user's own data. */
const afterEmployeeChange = ({ mode }: { mode: DataMode }): QueryKey[] => [
  employeeKeys.all(mode),
  meKeys.all(mode),
];

/** `{ id, input }` for the per-employee mutations. */
export interface EmployeeMutationVariables<I> {
  id: EmployeeId;
  input: I;
}

export function useCreateEmployee(): UseMutationResult<Employee, AppError, CreateEmployeeInput> {
  return useAppMutation({
    mutationFn: (services, input: CreateEmployeeInput) => services.employees.create(input),
    invalidate: afterEmployeeChange,
  });
}

export function useUpdateEmployee(): UseMutationResult<
  Employee,
  AppError,
  EmployeeMutationVariables<UpdateEmployeeInput>
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: EmployeeMutationVariables<UpdateEmployeeInput>) =>
      services.employees.update(id, input),
    invalidate: afterEmployeeChange,
  });
}

export function useActivateEmployee(): UseMutationResult<
  Employee,
  AppError,
  EmployeeMutationVariables<VersionInput>
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: EmployeeMutationVariables<VersionInput>) =>
      services.employees.activate(id, input),
    invalidate: afterEmployeeChange,
  });
}

export function useDeactivateEmployee(): UseMutationResult<
  Employee,
  AppError,
  EmployeeMutationVariables<DeactivateEmployeeInput>
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: EmployeeMutationVariables<DeactivateEmployeeInput>) =>
      services.employees.deactivate(id, input),
    invalidate: afterEmployeeChange,
  });
}

export function useAssignManager(): UseMutationResult<
  Employee,
  AppError,
  EmployeeMutationVariables<AssignManagerInput>
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: EmployeeMutationVariables<AssignManagerInput>) =>
      services.employees.assignManager(id, input),
    invalidate: afterEmployeeChange,
  });
}

export function useAssignRoles(): UseMutationResult<
  Employee,
  AppError,
  EmployeeMutationVariables<AssignRolesInput>
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: EmployeeMutationVariables<AssignRolesInput>) =>
      services.employees.assignRoles(id, input),
    invalidate: afterEmployeeChange,
  });
}
