import type {
  AttendanceCounts,
  AttendanceDay,
  AttendanceFilter,
  AttendanceRecord,
  DepartmentId,
  EmployeeId,
  IsoDate,
  IsoMonth,
  MonthAttendanceSummary,
  TeamAttendanceRow,
  TodayAttendance,
} from '@hrms/domain';
import type { DateRange, ListQuery } from '../common/list-query';
import type { Page } from '../common/page';

export interface CheckInOutInput {
  /** Client channel; adapters default to `WEB`. */
  source?: 'WEB' | 'MOBILE';
  /** `Idempotency-Key` (doc 05 §2); adapters generate one when omitted. */
  idempotencyKey?: string;
}

export type AttendanceRowSortField =
  | 'employeeName'
  | 'employeeCode'
  | 'department'
  | 'status'
  | 'checkInAt'
  | 'checkOutAt'
  | 'workedMinutes'
  | 'lateMinutes';

/** `GET /attendance/team?date`: the caller's direct reports. */
export interface TeamAttendanceQuery extends ListQuery<AttendanceRowSortField> {
  date: IsoDate;
  status?: AttendanceFilter;
  q?: string;
}

/** `GET /attendance/organization?date`: everyone (`attendance:read:any`). */
export interface OrganizationAttendanceQuery extends TeamAttendanceQuery {
  departmentId?: DepartmentId;
}

/** A page of rows plus the status counts for the whole (unfiltered-by-status) population. */
export interface AttendanceBoard extends Page<TeamAttendanceRow> {
  date: IsoDate;
  counts: AttendanceCounts;
}

export interface AttendanceService {
  /** `GET /me/attendance/today`. */
  today(): Promise<TodayAttendance>;
  /** `POST /attendance/check-in`. Second check-in → `DUPLICATE_CHECK_IN`. */
  checkIn(input?: CheckInOutInput): Promise<AttendanceRecord>;
  /** `POST /attendance/check-out`. → `NOT_CHECKED_IN` / `ALREADY_CHECKED_OUT`. */
  checkOut(input?: CheckInOutInput): Promise<AttendanceRecord>;
  /** `GET /me/attendance?from&to`: one entry per calendar day in the range. */
  myHistory(range: DateRange): Promise<AttendanceDay[]>;
  /** `GET /attendance/summary?month` for the caller. */
  monthSummary(month: IsoMonth): Promise<MonthAttendanceSummary>;
  /** Another employee's days (manager: team; admin: anyone; else `not_found`). */
  employeeHistory(employeeId: EmployeeId, range: DateRange): Promise<AttendanceDay[]>;
  /** `GET /attendance/summary?employeeId&month`. */
  employeeMonthSummary(employeeId: EmployeeId, month: IsoMonth): Promise<MonthAttendanceSummary>;
  /** `attendance:read:team`. */
  team(query: TeamAttendanceQuery): Promise<AttendanceBoard>;
  /** `attendance:read:any`. */
  organization(query: OrganizationAttendanceQuery): Promise<AttendanceBoard>;
}
