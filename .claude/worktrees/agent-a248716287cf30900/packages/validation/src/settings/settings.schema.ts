import { AccrualMethod } from '@hrms/domain';
import type { LeaveTypeId } from '@hrms/domain';
import { z } from 'zod';
import { codeSchema } from '../common/code';
import {
  countryCodeSchema,
  halfDayStepSchema,
  idSchema,
  isoDateSchema,
  optionalText,
  requiredText,
  timeZoneSchema,
  versionSchema,
  weekdayListSchema,
  weekdaySchema,
} from '../common/primitives';

/** /settings/company. Output = `UpdateCompanySettingsInput`. */
export const companySettingsSchema = z.object({
  name: requiredText(120),
  timeZone: timeZoneSchema,
  countryCode: countryCodeSchema,
  leaveYearStartMonth: z.number().int().min(1, 'Choose a month.').max(12, 'Choose a month.'),
  weekendDays: weekdayListSchema.refine(
    (d) => d.length < 7,
    'At least one day must be a working day.',
  ),
  weekStartsOn: weekdaySchema,
  version: versionSchema,
});

const leaveTypeFields = {
  code: codeSchema,
  name: requiredText(80),
  description: optionalText(500),
  isPaid: z.boolean(),
  requiresBalance: z.boolean(),
  allowHalfDay: z.boolean(),
};

/** Output = `CreateLeaveTypeInput`. */
export const leaveTypeFormSchema = z.object(leaveTypeFields);

/** Output = `UpdateLeaveTypeInput`. */
export const leaveTypeUpdateSchema = z.object({ ...leaveTypeFields, version: versionSchema });

const nonNegativeDays = halfDayStepSchema.refine((n) => n >= 0, 'Cannot be negative.');

const leavePolicyFields = {
  leaveTypeId: idSchema<LeaveTypeId>(),
  annualEntitlement: nonNegativeDays.refine((n) => n <= 366, 'At most 366 days.'),
  accrualMethod: z.enum(AccrualMethod),
  carryForwardMax: nonNegativeDays,
  maxConsecutiveDays: z
    .number()
    .int('Use whole days.')
    .min(1, 'At least 1 day.')
    .nullish()
    .transform((v) => v ?? null),
  minNoticeDays: z.number().int('Use whole days.').min(0, 'Cannot be negative.').max(365),
  allowNegativeBalance: z.boolean(),
  countHolidaysAndWeekends: z.boolean(),
  effectiveFrom: isoDateSchema,
};

const CARRY_LIMIT = {
  error: 'Carry-forward cannot exceed the annual entitlement.',
  path: ['carryForwardMax'],
};
const withinEntitlement = (v: { carryForwardMax: number; annualEntitlement: number }): boolean =>
  v.carryForwardMax <= v.annualEntitlement;

/** Output = `CreateLeavePolicyInput`. */
export const leavePolicyFormSchema = z
  .object(leavePolicyFields)
  .refine(withinEntitlement, CARRY_LIMIT);

/** Output = `UpdateLeavePolicyInput`. */
export const leavePolicyUpdateSchema = z
  .object({ ...leavePolicyFields, version: versionSchema })
  .refine(withinEntitlement, CARRY_LIMIT);

export type CompanySettingsForm = z.input<typeof companySettingsSchema>;
export type LeaveTypeForm = z.input<typeof leaveTypeFormSchema>;
export type LeavePolicyForm = z.input<typeof leavePolicyFormSchema>;
