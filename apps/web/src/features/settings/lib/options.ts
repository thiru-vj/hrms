import type { ComboboxOption } from '@hrms/ui-web';
import type { AccrualMethod, Weekday } from '@hrms/domain';

export const WEEKDAYS: readonly { value: Weekday; short: string; long: string }[] = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
];

export const MONTHS: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const ACCRUAL_LABEL: Record<AccrualMethod, string> = {
  ANNUAL_UPFRONT: 'Annual, up front',
  MONTHLY: 'Monthly',
};

/** Used when the runtime cannot list its zones (`Intl.supportedValuesOf`). */
const FALLBACK_ZONES = [
  'UTC',
  'America/Los_Angeles',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

/** IANA time zones of the runtime, always including `current` (so a saved zone shows). */
export function timeZoneOptions(current: string | null = null): ComboboxOption[] {
  let zones: string[];
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = FALLBACK_ZONES;
  }
  const all = new Set(['UTC', ...zones]);
  if (current) all.add(current);
  return [...all]
    .sort((a, b) => a.localeCompare(b))
    .map((zone) => ({
      value: zone,
      label: zone.replaceAll('_', ' '),
      keywords: [zone],
    }));
}

/** `[6, 7]` → "Sat, Sun"; `[]` → "None". */
export function describeDays(days: readonly Weekday[]): string {
  if (days.length === 0) return 'None';
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAYS[d - 1]?.short ?? String(d))
    .join(', ');
}
