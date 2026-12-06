import { ApproverType, OrganizationStatus, Weekday, asWorkScheduleId } from '@hrms/domain';
import type { CompanySettings, Organization, TimeZone } from '@hrms/domain';
import { DEMO_ORGANIZATION_ID, DEMO_ORGANIZATION_SLUG } from '../personas';
import type { SeedContext } from './context';

export const DEMO_ORGANIZATION_NAME = 'Lumen Works — Demo';
export const DEMO_EMAIL_DOMAIN = 'lumenworks.demo';
export const DEMO_WEEKEND_DAYS: Weekday[] = [Weekday.SATURDAY, Weekday.SUNDAY];
export const DEMO_WORKWEEK: Weekday[] = [
  Weekday.MONDAY,
  Weekday.TUESDAY,
  Weekday.WEDNESDAY,
  Weekday.THURSDAY,
  Weekday.FRIDAY,
];
export const DEMO_LEAVE_YEAR_START_MONTH = 1;
export const GENERAL_SCHEDULE_ID = asWorkScheduleId('sch-general');

/** A plausible country for a few common zones; anything else falls back to `US`. */
const COUNTRY_BY_ZONE: Readonly<Record<string, string>> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Singapore': 'SG',
  'Asia/Tokyo': 'JP',
  'Asia/Dubai': 'AE',
  'Australia/Sydney': 'AU',
  'Europe/London': 'GB',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Los_Angeles': 'US',
  'America/Toronto': 'CA',
  'America/Sao_Paulo': 'BR',
  UTC: 'US',
};

export function countryForZone(zone: TimeZone): string {
  return COUNTRY_BY_ZONE[zone] ?? 'US';
}

export function buildOrganization(ctx: SeedContext): {
  organization: Organization;
  settings: CompanySettings;
} {
  const countryCode = countryForZone(ctx.timeZone);
  return {
    organization: {
      id: DEMO_ORGANIZATION_ID,
      name: DEMO_ORGANIZATION_NAME,
      slug: DEMO_ORGANIZATION_SLUG,
      timeZone: ctx.timeZone,
      countryCode,
      leaveYearStartMonth: DEMO_LEAVE_YEAR_START_MONTH,
      status: OrganizationStatus.ACTIVE,
    },
    settings: {
      organizationId: DEMO_ORGANIZATION_ID,
      name: DEMO_ORGANIZATION_NAME,
      timeZone: ctx.timeZone,
      countryCode,
      leaveYearStartMonth: DEMO_LEAVE_YEAR_START_MONTH,
      weekendDays: [...DEMO_WEEKEND_DAYS],
      workweek: [...DEMO_WORKWEEK],
      weekStartsOn: Weekday.MONDAY,
      defaultScheduleId: GENERAL_SCHEDULE_ID,
      approvalPolicy: {
        subject: 'LEAVE',
        steps: [ApproverType.REPORTING_MANAGER, ApproverType.ORG_ADMIN],
      },
      // Two settings changes are in the audit log (see audit.ts).
      version: 3,
    },
  };
}
