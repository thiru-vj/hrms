import type { AttendanceStatus } from '../enums/attendance';
import type { EmploymentStatus, EmploymentType } from '../enums/people';
import type { IsoDate, IsoInstant, IsoMonth } from '../ids';
import type { Permission } from '../permissions/permissions';

/** Report slugs; they match the REST paths `GET /reports/{type}` (doc 05 §3). */
export const ReportType = {
  EMPLOYEES: 'employees',
  ATTENDANCE: 'attendance',
  ATTENDANCE_MONTHLY: 'attendance-monthly',
  LEAVE_UTILIZATION: 'leave-utilization',
  DEPARTMENTS: 'departments',
  AVAILABILITY: 'availability',
} as const;
export type ReportType = (typeof ReportType)[keyof typeof ReportType];
export const REPORT_TYPES: readonly ReportType[] = Object.values(ReportType);

export interface EmployeeReportRow {
  employeeCode: string;
  fullName: string;
  workEmail: string;
  department: string | null;
  designation: string | null;
  manager: string | null;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  dateOfJoining: IsoDate;
  dateOfExit: IsoDate | null;
}

/** Daily attendance, one row per employee per date. */
export interface AttendanceReportRow {
  date: IsoDate;
  employeeCode: string;
  fullName: string;
  department: string | null;
  status: AttendanceStatus | null;
  checkInAt: IsoInstant | null;
  checkOutAt: IsoInstant | null;
  workedMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  missingCheckout: boolean;
}

export interface AttendanceMonthlyReportRow {
  month: IsoMonth;
  employeeCode: string;
  fullName: string;
  department: string | null;
  workingDays: number;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  onLeave: number;
  totalWorkedMinutes: number;
  /** 0..1 */
  attendanceRate: number;
}

export interface LeaveUtilizationReportRow {
  employeeCode: string;
  fullName: string;
  department: string | null;
  leaveType: string;
  leaveYear: number;
  entitled: number;
  carriedForward: number;
  adjusted: number;
  used: number;
  pending: number;
  available: number;
  /** used / (entitled + carriedForward + adjusted), 0..1. */
  utilization: number;
}

export interface DepartmentReportRow {
  departmentCode: string;
  name: string;
  head: string | null;
  headcount: number;
  active: number;
  onNotice: number;
  presentToday: number;
  onLeaveToday: number;
  /** Over the report period, 0..1. */
  attendanceRate: number;
}

export const Availability = {
  AVAILABLE: 'AVAILABLE',
  ON_LEAVE: 'ON_LEAVE',
  HALF_DAY_LEAVE: 'HALF_DAY_LEAVE',
  HOLIDAY: 'HOLIDAY',
  WEEKLY_OFF: 'WEEKLY_OFF',
} as const;
export type Availability = (typeof Availability)[keyof typeof Availability];

export interface AvailabilityReportRow {
  date: IsoDate;
  employeeCode: string;
  fullName: string;
  department: string | null;
  availability: Availability;
  leaveType: string | null;
}

/** Row type per report. */
export interface ReportRowMap {
  employees: EmployeeReportRow;
  attendance: AttendanceReportRow;
  'attendance-monthly': AttendanceMonthlyReportRow;
  'leave-utilization': LeaveUtilizationReportRow;
  departments: DepartmentReportRow;
  availability: AvailabilityReportRow;
}
export type ReportRow<T extends ReportType = ReportType> = ReportRowMap[T];

export interface ReportDefinition {
  type: ReportType;
  title: string;
  description: string;
  /** Holding either permission grants access; the scope (team / org) follows the one held. */
  permissions: readonly Permission[];
}

/** Report catalogue shown on /reports. Managers get team-scoped data. */
export const REPORT_CATALOG: readonly ReportDefinition[] = [
  {
    type: ReportType.EMPLOYEES,
    title: 'Employees',
    description: 'Directory with department, designation, manager and employment status.',
    permissions: ['report:read:team', 'report:read:any'],
  },
  {
    type: ReportType.ATTENDANCE,
    title: 'Daily attendance',
    description: 'Check-in, check-out, worked time, late and early flags per day.',
    permissions: ['report:read:team', 'report:read:any'],
  },
  {
    type: ReportType.ATTENDANCE_MONTHLY,
    title: 'Monthly attendance',
    description: 'Per-employee monthly totals and attendance rate.',
    permissions: ['report:read:team', 'report:read:any'],
  },
  {
    type: ReportType.LEAVE_UTILIZATION,
    title: 'Leave utilization',
    description: 'Entitlement, usage and remaining balance per leave type.',
    permissions: ['report:read:team', 'report:read:any'],
  },
  {
    type: ReportType.DEPARTMENTS,
    title: 'Departments',
    description: 'Headcount, attendance and leave by department.',
    permissions: ['report:read:any'],
  },
  {
    type: ReportType.AVAILABILITY,
    title: 'Availability',
    description: 'Who is available, on leave or off on each day of a range.',
    permissions: ['report:read:team', 'report:read:any'],
  },
];
