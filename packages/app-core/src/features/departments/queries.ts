import type {
  AppError,
  DepartmentListQuery,
  DepartmentMembersQuery,
  HeadCandidatesQuery,
  Page,
} from '@hrms/data-access';
import type {
  Department,
  DepartmentId,
  EmployeeRef,
  EmployeeSummary,
  RecordStatus,
} from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { departmentKeys } from './keys';

/** `departments.list`: one page, the previous page stays while the next loads. */
export function useDepartments(
  params: DepartmentListQuery,
): UseQueryResult<Page<Department>, AppError> {
  return useAppQuery({
    queryKey: (mode) => departmentKeys.list(mode, params),
    queryFn: (services) => services.departments.list(params),
    placeholderData: keepPreviousData,
  });
}

/** Every department, unpaged (pickers, the tree view). */
export function useAllDepartments(
  filter: { status?: RecordStatus } = {},
): UseQueryResult<Department[], AppError> {
  return useAppQuery({
    queryKey: (mode) => departmentKeys.options(mode, filter),
    queryFn: (services) => services.departments.listAll(filter),
  });
}

export function useDepartment(
  id: DepartmentId | null | undefined,
): UseQueryResult<Department, AppError> {
  return useAppQuery({
    queryKey: (mode) => departmentKeys.detail(mode, id ?? ''),
    queryFn: (services) =>
      id ? services.departments.get(id) : Promise.reject(new Error('id is required')),
    enabled: Boolean(id),
  });
}

export function useDepartmentMembers(
  id: DepartmentId,
  params: DepartmentMembersQuery,
): UseQueryResult<Page<EmployeeSummary>, AppError> {
  return useAppQuery({
    queryKey: (mode) => departmentKeys.members(mode, id, params),
    queryFn: (services) => services.departments.listMembers(id, params),
    placeholderData: keepPreviousData,
  });
}

/** Active employees for the head picker (admin only; pass `enabled: false` otherwise). */
export function useDepartmentHeadCandidates(
  params: HeadCandidatesQuery,
  options: { enabled?: boolean } = {},
): UseQueryResult<EmployeeRef[], AppError> {
  return useAppQuery({
    queryKey: (mode) => departmentKeys.headCandidates(mode, params),
    queryFn: (services) => services.departments.headCandidates(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}
