import type { ApprovalPolicy, CompanySettings, Weekday } from '@hrms/domain';
import type { VersionInput } from './shared';

/** `PUT /organization/settings`. `workweek` is derived from `weekendDays`. */
export interface UpdateCompanySettingsInput extends VersionInput {
  name: string;
  timeZone: string;
  countryCode: string;
  leaveYearStartMonth: number;
  weekendDays: Weekday[];
  weekStartsOn: Weekday;
}

/** Organization settings. Reading is open to every signed-in user; writes need `settings:manage`. */
export interface SettingsService {
  getCompany(): Promise<CompanySettings>;
  /** Changing weekend days changes leave day counts and attendance evaluation (B27). */
  updateCompany(input: UpdateCompanySettingsInput): Promise<CompanySettings>;
  /** Read-only in v1. */
  getApprovalPolicy(): Promise<ApprovalPolicy>;
}
