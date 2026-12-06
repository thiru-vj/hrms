import type { Weekday } from '@hrms/domain';

export const WEEKDAY_OPTIONS: readonly { value: Weekday; short: string; long: string }[] = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
];

/** `[1,2,3,4,5]` → "Mon–Fri"; otherwise a comma list of short names. */
export function describeWorkingDays(days: readonly Weekday[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first === undefined || last === undefined) return 'No working days';
  const contiguous = sorted.length > 2 && last - first + 1 === sorted.length;
  const name = (d: Weekday) => WEEKDAY_OPTIONS[d - 1]?.short ?? String(d);
  return contiguous ? `${name(first)}–${name(last)}` : sorted.map(name).join(', ');
}

/** Shift length in minutes; an end at or before the start ends the next day. */
export function shiftMinutes(startTime: string, endTime: string): number {
  const toMinutes = (t: string) => {
    const [h = 0, m = 0] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const diff = toMinutes(endTime) - toMinutes(startTime);
  return diff > 0 ? diff : diff + 24 * 60;
}

/** `540` → "9 h", `510` → "8 h 30 min". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
