import type { AppError, UpdateCompanySettingsInput } from '@hrms/data-access';
import type { CompanySettings, DataMode } from '@hrms/domain';
import type { QueryKey, UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { attendanceKeys } from '../attendance/keys';
import { auditKeys } from '../audit/keys';
import { dashboardKeys } from '../dashboards/keys';
import { employeeKeys } from '../employees/keys';
import { leaveKeys } from '../leave/keys';
import { meKeys } from '../me/keys';
import { settingsKeys } from './keys';

/**
 * Weekend days change leave day counts (previews, balances, the calendar) and attendance
 * evaluation (working days, absences, lateness), so everything built on them is refetched.
 * The org time zone is the default zone of employees and of the signed-in user.
 */
function afterSettingsChange({ mode }: { mode: DataMode }): readonly QueryKey[] {
  return [
    settingsKeys.all(mode),
    leaveKeys.all(mode),
    attendanceKeys.all(mode),
    dashboardKeys.all(mode),
    employeeKeys.all(mode),
    meKeys.all(mode),
    auditKeys.all(mode),
  ];
}

/** `PUT /organization/settings` (`settings:manage`). A stale `version` → `VERSION_CONFLICT`. */
export function useUpdateCompanySettings(): UseMutationResult<
  CompanySettings,
  AppError,
  UpdateCompanySettingsInput
> {
  return useAppMutation({
    mutationFn: (services, input: UpdateCompanySettingsInput) =>
      services.settings.updateCompany(input),
    invalidate: afterSettingsChange,
  });
}
