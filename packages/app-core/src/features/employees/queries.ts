import type {
  AppError,
  EmployeeListQuery,
  EmployeeLookups,
  EmployeeSortField,
  ListQuery,
  Page,
} from '@hrms/data-access';
import type { Employee, EmployeeId, EmployeeSummary } from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { employeeKeys } from './keys';

/** The employee directory (org for admins, direct reports for managers). */
export function useEmployees(
  params: EmployeeListQuery,
  options: { enabled?: boolean } = {},
): UseQueryResult<Page<EmployeeSummary>, AppError> {
  return useAppQuery({
    queryKey: (mode) => employeeKeys.list(mode, params),
    queryFn: (services) => services.employees.list(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useEmployee(id: EmployeeId): UseQueryResult<Employee, AppError> {
  return useAppQuery({
    queryKey: (mode) => employeeKeys.detail(mode, id),
    queryFn: (services) => services.employees.get(id),
  });
}

/** Direct reports of an employee. */
export function useEmployeeTeam(
  id: EmployeeId,
  params: ListQuery<EmployeeSortField> = {},
): UseQueryResult<Page<EmployeeSummary>, AppError> {
  return useAppQuery({
    queryKey: (mode) => employeeKeys.team(mode, id, params),
    queryFn: (services) => services.employees.team(id, params),
    placeholderData: keepPreviousData,
  });
}

/** Active departments, designations and schedules for filters and pickers. */
export function useEmployeeLookups(
  options: { enabled?: boolean } = {},
): UseQueryResult<EmployeeLookups, AppError> {
  return useAppQuery({
    queryKey: employeeKeys.lookups,
    queryFn: (services) => services.employees.lookups(),
    staleTime: 5 * 60_000,
    enabled: options.enabled ?? true,
  });
}
