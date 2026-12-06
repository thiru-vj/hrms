import type { AppError } from '@hrms/data-access';
import type { ApprovalPolicy, CompanySettings } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { settingsKeys } from './keys';

/** Company settings (every signed-in user; `/settings/company`, calendars, day counting). */
export function useCompanySettings(
  options: { enabled?: boolean } = {},
): UseQueryResult<CompanySettings, AppError> {
  return useAppQuery({
    queryKey: settingsKeys.company,
    queryFn: (services) => services.settings.getCompany(),
    staleTime: 5 * 60_000,
    enabled: options.enabled ?? true,
  });
}

/** The leave approval chain (read-only in v1). */
export function useApprovalPolicy(): UseQueryResult<ApprovalPolicy, AppError> {
  return useAppQuery({
    queryKey: settingsKeys.approvalPolicy,
    queryFn: (services) => services.settings.getApprovalPolicy(),
    staleTime: 5 * 60_000,
  });
}
