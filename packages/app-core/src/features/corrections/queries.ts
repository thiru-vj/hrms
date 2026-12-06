import type { AppError, CorrectionListQuery, Page } from '@hrms/data-access';
import type { CorrectionRequest, CorrectionRequestId } from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { correctionKeys } from './keys';

/** `mine` (the caller's requests) or `review` (the queue the caller may decide on). */
export function useCorrections(
  query: CorrectionListQuery,
  options: { enabled?: boolean } = {},
): UseQueryResult<Page<CorrectionRequest>, AppError> {
  return useAppQuery({
    queryKey: (mode) => correctionKeys.list(mode, query),
    queryFn: (services) => services.corrections.list(query),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useCorrection(
  id: CorrectionRequestId,
): UseQueryResult<CorrectionRequest, AppError> {
  return useAppQuery({
    queryKey: (mode) => correctionKeys.detail(mode, id),
    queryFn: (services) => services.corrections.get(id),
  });
}
