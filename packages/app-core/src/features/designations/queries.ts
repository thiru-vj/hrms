import type { AppError, DesignationListQuery, Page } from '@hrms/data-access';
import type { Designation, DesignationId, RecordStatus } from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { designationKeys } from './keys';

/** `designations.list`: one page, the previous page stays while the next loads. */
export function useDesignations(
  params: DesignationListQuery,
): UseQueryResult<Page<Designation>, AppError> {
  return useAppQuery({
    queryKey: (mode) => designationKeys.list(mode, params),
    queryFn: (services) => services.designations.list(params),
    placeholderData: keepPreviousData,
  });
}

/** Every designation, unpaged (pickers, the hierarchy tree). */
export function useAllDesignations(
  filter: { status?: RecordStatus } = {},
): UseQueryResult<Designation[], AppError> {
  return useAppQuery({
    queryKey: (mode) => designationKeys.options(mode, filter),
    queryFn: (services) => services.designations.listAll(filter),
  });
}

export function useDesignation(
  id: DesignationId | null | undefined,
): UseQueryResult<Designation, AppError> {
  return useAppQuery({
    queryKey: (mode) => designationKeys.detail(mode, id ?? ''),
    queryFn: (services) =>
      id ? services.designations.get(id) : Promise.reject(new Error('id is required')),
    enabled: Boolean(id),
  });
}
