import { AppError } from '@hrms/data-access';
import type { SettingsService, UpdateCompanySettingsInput } from '@hrms/data-access';
import type { ApprovalPolicy, CompanySettings, Weekday } from '@hrms/domain';
import { ISO_WEEKDAYS, isValidTimeZone } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';

const isWeekday = (value: unknown): value is Weekday =>
  typeof value === 'number' && (ISO_WEEKDAYS as readonly number[]).includes(value);

/** Validate and normalize the editable fields (the same rules as `companySettingsSchema`). */
function fieldsOf(
  input: UpdateCompanySettingsInput,
): Omit<UpdateCompanySettingsInput, 'version'> & { workweek: Weekday[] } {
  const name = input.name.trim();
  if (name === '') throw mockErrors.validation('name', 'This field is required.', 'required');
  if (name.length > 120) throw mockErrors.validation('name', 'At most 120 characters.');
  const timeZone = input.timeZone.trim();
  if (!isValidTimeZone(timeZone)) {
    throw mockErrors.validation('timeZone', 'Choose a valid time zone.');
  }
  const countryCode = input.countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(countryCode)) {
    throw mockErrors.validation('countryCode', 'Use a two-letter country code.');
  }
  const month = input.leaveYearStartMonth;
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw mockErrors.validation('leaveYearStartMonth', 'Choose a month.');
  }
  if (!input.weekendDays.every(isWeekday)) {
    throw mockErrors.validation('weekendDays', 'Choose days of the week.');
  }
  const weekendDays = [...new Set(input.weekendDays)].sort((a, b) => a - b);
  if (weekendDays.length !== input.weekendDays.length) {
    throw mockErrors.validation('weekendDays', 'Each day can be selected once.');
  }
  if (weekendDays.length >= 7) {
    throw mockErrors.validation('weekendDays', 'At least one day must be a working day.');
  }
  if (!isWeekday(input.weekStartsOn)) {
    throw mockErrors.validation('weekStartsOn', 'Choose a day of the week.');
  }
  return {
    name,
    timeZone,
    countryCode,
    leaveYearStartMonth: month,
    weekendDays,
    workweek: ISO_WEEKDAYS.filter((d) => !weekendDays.includes(d)),
    weekStartsOn: input.weekStartsOn,
  };
}

const copy = (s: CompanySettings): CompanySettings => ({
  ...s,
  weekendDays: [...s.weekendDays],
  workweek: [...s.workweek],
  approvalPolicy: { ...s.approvalPolicy, steps: [...s.approvalPolicy.steps] },
});

/**
 * `settings` in demo mode (B27). Reading is open to every signed-in user; `updateCompany`
 * needs `settings:manage` (admin).
 *
 * Rules:
 * - optimistic concurrency on the singleton: a stale `version` → `VERSION_CONFLICT`
 * - `workweek` is derived from `weekendDays`; at least one working day must remain
 * - name, time zone, country and leave-year start are mirrored onto `organization`
 * - leave day counts and attendance evaluation read `settings.weekendDays` straight from
 *   the DB, so a change applies to the next preview / evaluation (the attendance leave
 *   index is memoized on the weekend days too)
 */
export function createSettingsService(ctx: MockContext): SettingsService {
  return {
    getCompany() {
      ctx.requireActor();
      return Promise.resolve(copy(ctx.db.data.settings));
    },

    updateCompany(input) {
      ctx.requirePermission('settings:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.data.settings;
          if (input.version !== before.version) {
            throw new AppError('conflict', 'VERSION_CONFLICT', undefined, {
              details: {
                collection: 'settings',
                expectedVersion: input.version,
                actualVersion: before.version,
              },
            });
          }
          const after: CompanySettings = {
            ...before,
            ...fieldsOf(input),
            version: before.version + 1,
          };
          ctx.db.setSingleton('settings', after);
          const org = ctx.db.data.organization;
          ctx.db.setSingleton('organization', {
            ...org,
            name: after.name,
            timeZone: after.timeZone,
            countryCode: after.countryCode,
            leaveYearStartMonth: after.leaveYearStartMonth,
          });
          ctx.audit({
            action: 'SETTINGS_UPDATED',
            entityType: 'SETTINGS',
            entityId: after.organizationId,
            entityLabel: 'Company settings',
            before,
            after,
          });
          return copy(after);
        }),
      );
    },

    getApprovalPolicy() {
      ctx.requireActor();
      const policy: ApprovalPolicy = ctx.db.data.settings.approvalPolicy;
      return Promise.resolve({ ...policy, steps: [...policy.steps] });
    },
  };
}
