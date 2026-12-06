import type { Weekday } from '../enums/attendance';
import type { ApproverType } from '../enums/leave';
import type { OrganizationStatus } from '../enums/people';
import type { OrganizationId, TimeZone, WorkScheduleId } from '../ids';
import type { Versioned } from './common';

export interface Organization {
  id: OrganizationId;
  name: string;
  /** Workspace identifier used on the live login form. */
  slug: string;
  timeZone: TimeZone;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
  /** 1 = January … 12 = December. */
  leaveYearStartMonth: number;
  status: OrganizationStatus;
}

/** Approval chain applied to new leave requests (read-only in v1). */
export interface ApprovalPolicy {
  subject: 'LEAVE';
  steps: ApproverType[];
}

/** Company settings (`organization_settings`), edited on /settings/company. */
export interface CompanySettings extends Versioned {
  organizationId: OrganizationId;
  name: string;
  timeZone: TimeZone;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
  /** 1 = January … 12 = December. */
  leaveYearStartMonth: number;
  /** Non-working days of the week. Drives leave day counts and attendance evaluation. */
  weekendDays: Weekday[];
  /** Working days of the week: the complement of `weekendDays` (derived, read-only). */
  workweek: Weekday[];
  /** First column of calendars. */
  weekStartsOn: Weekday;
  defaultScheduleId: WorkScheduleId | null;
  approvalPolicy: ApprovalPolicy;
}
