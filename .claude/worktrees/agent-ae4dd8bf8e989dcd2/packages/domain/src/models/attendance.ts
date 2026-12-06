import type { AttendanceSource, AttendanceStatus, CorrectionStatus } from '../enums/attendance';
import type { LeaveSession } from '../enums/leave';
import type {
  AttendanceRecordId,
  CorrectionRequestId,
  EmployeeId,
  HolidayId,
  IsoDate,
  IsoInstant,
  IsoMonth,
  LeaveRequestId,
  TimeZone,
} from '../ids';
import type { ActorRef, DepartmentRef, DesignationRef, EmployeeRef, Versioned } from './common';
import type { ScheduleSnapshot } from './schedule';

/** Result of evaluating a day against a schedule (see `rules/attendance/evaluate-day`). */
export interface AttendanceEvaluation {
  workedMinutes: number;
  /** Minutes after schedule start; 0 when within grace. */
  lateMinutes: number;
  /** Minutes before schedule end; 0 when not checked out yet. */
  earlyDepartureMinutes: number;
  /** Checked in, but the day ended without a check-out. */
  missingCheckout: boolean;
  status: AttendanceStatus;
}

/** One stored attendance record (`attendance_records`), one per employee per work date. */
export interface AttendanceRecord extends AttendanceEvaluation, Versioned {
  id: AttendanceRecordId;
  employeeId: EmployeeId;
  workDate: IsoDate;
  checkInAt: IsoInstant | null;
  checkOutAt: IsoInstant | null;
  /** Zone used to derive `workDate`. */
  zoneId: TimeZone;
  schedule: ScheduleSnapshot | null;
  source: AttendanceSource;
}

/** Leave covering (part of) a calendar day. */
export interface DayLeaveInfo {
  requestId: LeaveRequestId;
  leaveTypeName: string;
  /** 1 = full day, 0.5 = half day. */
  portion: number;
  session: LeaveSession;
}

/**
 * One calendar day in "my attendance" views (month calendar + history table).
 * Combines the record (if any) with holidays, leave and weekends.
 */
export interface AttendanceDay {
  date: IsoDate;
  /** `null` for future days and for today before any decision can be made. */
  status: AttendanceStatus | null;
  recordId: AttendanceRecordId | null;
  checkInAt: IsoInstant | null;
  checkOutAt: IsoInstant | null;
  workedMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  missingCheckout: boolean;
  isWorkingDay: boolean;
  holiday: { id: HolidayId; name: string } | null;
  leave: DayLeaveInfo | null;
  /** A correction for this day is waiting for review. */
  hasPendingCorrection: boolean;
}

/** `attendance.today()`: everything the check-in card needs. */
export interface TodayAttendance {
  date: IsoDate;
  zoneId: TimeZone;
  /** Echo of the server's notion of now, so the live timer can be anchored. */
  serverNow: IsoInstant;
  record: AttendanceRecord | null;
  schedule: ScheduleSnapshot | null;
  isWorkingDay: boolean;
  holiday: { id: HolidayId; name: string } | null;
  leave: DayLeaveInfo | null;
  canCheckIn: boolean;
  canCheckOut: boolean;
}

/** Per-month counts for one employee (`GET /attendance/summary?employeeId&month`). */
export interface MonthAttendanceSummary {
  employeeId: EmployeeId;
  month: IsoMonth;
  /** Working days in the month up to and including today. */
  workingDays: number;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  onLeave: number;
  holidays: number;
  weeklyOff: number;
  earlyDepartures: number;
  missingCheckouts: number;
  totalWorkedMinutes: number;
  averageWorkedMinutes: number;
  /** present (incl. half days) / workingDays, 0..1. */
  attendanceRate: number;
}

/** Status counts for a team or organization on one date (chips, stacked bars). */
export interface AttendanceCounts {
  total: number;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  onLeave: number;
  holiday: number;
  weeklyOff: number;
  notMarked: number;
  earlyDeparture: number;
  missingCheckout: number;
}

/** One employee's attendance on a date (team / organization tables). */
export interface TeamAttendanceRow {
  employee: EmployeeRef;
  department: DepartmentRef | null;
  designation: DesignationRef | null;
  date: IsoDate;
  /** `null` = no record yet (not checked in). */
  status: AttendanceStatus | null;
  recordId: AttendanceRecordId | null;
  checkInAt: IsoInstant | null;
  checkOutAt: IsoInstant | null;
  workedMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  missingCheckout: boolean;
  leave: DayLeaveInfo | null;
}

export interface CorrectionRequest extends Versioned {
  id: CorrectionRequestId;
  employee: EmployeeRef;
  attendanceRecordId: AttendanceRecordId | null;
  workDate: IsoDate;
  /** Values on the record when the request was made. */
  originalCheckIn: IsoInstant | null;
  originalCheckOut: IsoInstant | null;
  requestedCheckIn: IsoInstant | null;
  requestedCheckOut: IsoInstant | null;
  reason: string;
  status: CorrectionStatus;
  reviewer: ActorRef | null;
  reviewedAt: IsoInstant | null;
  reviewComment: string | null;
  createdAt: IsoInstant;
}
