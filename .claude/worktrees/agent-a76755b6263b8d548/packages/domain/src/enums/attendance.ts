import type { IsoWeekday } from '@hrms/shared-utils';

/** Stored status of an attendance day (doc 04 `attendance_records.status`). */
export const AttendanceStatus = {
  PRESENT: 'PRESENT',
  HALF_DAY: 'HALF_DAY',
  ABSENT: 'ABSENT',
  ON_LEAVE: 'ON_LEAVE',
  HOLIDAY: 'HOLIDAY',
  WEEKLY_OFF: 'WEEKLY_OFF',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];
export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = Object.values(AttendanceStatus);

/**
 * Filter values for team / organization attendance: a stored status, or one of the
 * derived buckets `LATE` (checked in after grace) and `NOT_MARKED` (no record yet today).
 */
export const AttendanceFilter = {
  ...AttendanceStatus,
  LATE: 'LATE',
  NOT_MARKED: 'NOT_MARKED',
} as const;
export type AttendanceFilter = (typeof AttendanceFilter)[keyof typeof AttendanceFilter];
export const ATTENDANCE_FILTERS: readonly AttendanceFilter[] = Object.values(AttendanceFilter);

export const AttendanceSource = {
  WEB: 'WEB',
  MOBILE: 'MOBILE',
  CORRECTION: 'CORRECTION',
  SYSTEM: 'SYSTEM',
} as const;
export type AttendanceSource = (typeof AttendanceSource)[keyof typeof AttendanceSource];
export const ATTENDANCE_SOURCES: readonly AttendanceSource[] = Object.values(AttendanceSource);

export const CorrectionStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
} as const;
export type CorrectionStatus = (typeof CorrectionStatus)[keyof typeof CorrectionStatus];
export const CORRECTION_STATUSES: readonly CorrectionStatus[] = Object.values(CorrectionStatus);

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = IsoWeekday;
export const Weekday = {
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
  SUNDAY: 7,
} as const satisfies Record<string, IsoWeekday>;
export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const HolidayType = { PUBLIC: 'PUBLIC', OPTIONAL: 'OPTIONAL' } as const;
export type HolidayType = (typeof HolidayType)[keyof typeof HolidayType];
export const HOLIDAY_TYPES: readonly HolidayType[] = Object.values(HolidayType);
