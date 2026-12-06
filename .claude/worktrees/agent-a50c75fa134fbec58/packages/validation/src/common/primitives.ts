/**
 * Reusable field schemas. Conventions:
 * - text is trimmed; optional text turns `''` into `null` (forms send empty strings)
 * - optional values are `null`, never `undefined` (matches the data-access input types)
 * - IDs are validated as non-empty strings and typed as the domain's branded IDs
 */
import { isIsoDate, isLocalTime, isValidTimeZone, localTimeToMinutes } from '@hrms/shared-utils';
import type { Weekday } from '@hrms/domain';
import { z } from 'zod';

/** Forms send '' for empty inputs: treat '', undefined and null alike. */
export function emptyToNull(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === '' ? null : value;
}

export const MESSAGES = {
  required: 'This field is required.',
  email: 'Enter a valid email address.',
  date: 'Enter a valid date (YYYY-MM-DD).',
  time: 'Enter a time as HH:mm (24-hour).',
  timeZone: 'Choose a valid time zone.',
  phone: 'Enter a valid phone number.',
  countryCode: 'Use a two-letter country code (e.g. IN, US).',
  version: 'Missing record version. Reload and try again.',
} as const;

/** Required, trimmed text with a max length. */
export function requiredText(max = 200): z.ZodString {
  return z.string().trim().min(1, MESSAGES.required).max(max, `At most ${max} characters.`);
}

/** Optional trimmed text: `''`, `undefined` and `null` all become `null`. */
export function optionalText(max = 500) {
  return z.string().trim().max(max, `At most ${max} characters.`).nullish().transform(emptyToNull);
}

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email(MESSAGES.email));

export const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .nullish()
  .transform(emptyToNull)
  .pipe(z.email(MESSAGES.email).nullable());

export const isoDateSchema = z.string().trim().refine(isIsoDate, MESSAGES.date);
export const optionalIsoDateSchema = z
  .string()
  .trim()
  .nullish()
  .transform(emptyToNull)
  .refine((v) => v === null || isIsoDate(v), MESSAGES.date);

export const isoMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Enter a month as YYYY-MM.');

export const localTimeSchema = z.string().trim().refine(isLocalTime, MESSAGES.time);
export const optionalLocalTimeSchema = z
  .string()
  .trim()
  .nullish()
  .transform(emptyToNull)
  .refine((v) => v === null || isLocalTime(v), MESSAGES.time);

export const timeZoneSchema = z.string().trim().refine(isValidTimeZone, MESSAGES.timeZone);
export const optionalTimeZoneSchema = z
  .string()
  .trim()
  .nullish()
  .transform(emptyToNull)
  .refine((v) => v === null || isValidTimeZone(v), MESSAGES.timeZone);

export const countryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, MESSAGES.countryCode);

const PHONE_RE = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;
export const phoneSchema = z.string().trim().regex(PHONE_RE, MESSAGES.phone);
export const optionalPhoneSchema = z
  .string()
  .trim()
  .nullish()
  .transform(emptyToNull)
  .refine((v) => v === null || PHONE_RE.test(v), MESSAGES.phone);

export const versionSchema = z
  .number({ error: MESSAGES.version })
  .int(MESSAGES.version)
  .nonnegative(MESSAGES.version);

/** A branded ID: a non-empty string typed as `T`. */
export function idSchema<T extends string>() {
  return z
    .string()
    .trim()
    .min(1, MESSAGES.required)
    .transform((v) => v as T);
}

/** An optional branded ID: `''`, `undefined` and `null` become `null`. */
export function optionalIdSchema<T extends string>() {
  return z
    .string()
    .trim()
    .nullish()
    .transform((v) => emptyToNull(v) as T | null);
}

export const weekdaySchema = z.literal([1, 2, 3, 4, 5, 6, 7], {
  error: 'Choose a day of the week.',
}) satisfies z.ZodType<Weekday>;

/** Distinct weekdays, sorted Monday → Sunday. */
export const weekdayListSchema = z
  .array(weekdaySchema)
  .refine((days) => new Set(days).size === days.length, 'Each day can be selected once.')
  .transform((days) => [...days].sort((a, b) => a - b));

/** Whole days, `0.5` steps (leave amounts). */
export const halfDayStepSchema = z
  .number()
  .refine((n) => Number.isFinite(n) && Number.isInteger(n * 2), 'Use whole or half days.');

export const addressSchema = z.object({
  line1: requiredText(200),
  line2: optionalText(200),
  city: requiredText(100),
  state: optionalText(100),
  postalCode: optionalText(20),
  countryCode: countryCodeSchema,
});

export const emergencyContactSchema = z.object({
  name: requiredText(120),
  relationship: requiredText(60),
  phone: phoneSchema,
});

/** `HH:mm` strings compared as minutes after midnight. */
export function timeIsAfter(later: string, earlier: string): boolean {
  return localTimeToMinutes(later) > localTimeToMinutes(earlier);
}
