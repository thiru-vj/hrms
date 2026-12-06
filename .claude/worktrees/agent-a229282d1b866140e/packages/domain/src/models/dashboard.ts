import type { DepartmentId, IsoDate, IsoInstant, LeaveTypeId } from '../ids';
import type { AttendanceCounts, MonthAttendanceSummary, TodayAttendance } from './attendance';
import type { AuditLog } from './audit';
import type { DepartmentRef, EmployeeRef } from './common';
import type { EmployeeSummary } from './employee';
import type { Holiday } from './holiday';
import type { LeaveBalance, LeaveCalendarEntry, LeaveRequest } from './leave';
import type { Notification } from './notification';

interface DashboardMeta {
  /** The business date the dashboard describes (in the viewer's zone). */
  date: IsoDate;
  generatedAt: IsoInstant;
}

/** Staff dashboard (doc 08 §3, right column). */
export interface StaffDashboard extends DashboardMeta {
  profile: EmployeeSummary;
  today: TodayAttendance;
  /** Donut: present / late / absent / leave. */
  monthSummary: MonthAttendanceSummary;
  balances: LeaveBalance[];
  recentRequests: LeaveRequest[];
  upcomingHolidays: Holiday[];
  latestNotifications: Notification[];
  unreadNotifications: number;
}

export interface ManagerKpis {
  teamSize: number;
  present: number;
  absent: number;
  onLeave: number;
  late: number;
  pendingApprovals: number;
}

/** Manager dashboard (doc 08 §3, middle column). */
export interface ManagerDashboard extends DashboardMeta {
  kpis: ManagerKpis;
  /** Stacked bar by status. */
  teamToday: AttendanceCounts;
  /** Next 14 days. */
  upcomingTeamLeaves: LeaveCalendarEntry[];
  /** Top of the approval queue (length ≤ 5); `kpis.pendingApprovals` is the full count. */
  approvalQueue: LeaveRequest[];
}

export interface AdminKpis {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  absentToday: number;
  onLeaveToday: number;
  pendingLeave: number;
}

export interface AttendanceTrendPoint {
  date: IsoDate;
  present: number;
  absent: number;
  late: number;
  onLeave: number;
}

export interface DepartmentHeadcount {
  department: DepartmentRef;
  headcount: number;
}

export interface LeaveByType {
  leaveTypeId: LeaveTypeId;
  name: string;
  /** Approved days this leave year. */
  days: number;
  requests: number;
}

export interface LeaveUtilization {
  leaveTypeId: LeaveTypeId;
  name: string;
  entitled: number;
  used: number;
  /** used / entitled, 0..1 (0 when nothing is entitled). */
  utilization: number;
}

export const AbsenceReason = {
  ABSENT: 'ABSENT',
  ON_LEAVE: 'ON_LEAVE',
  NOT_CHECKED_IN: 'NOT_CHECKED_IN',
} as const;
export type AbsenceReason = (typeof AbsenceReason)[keyof typeof AbsenceReason];

export interface AbsenteeRow {
  employee: EmployeeRef;
  departmentId: DepartmentId | null;
  departmentName: string | null;
  reason: AbsenceReason;
  leaveTypeName: string | null;
}

/** Admin dashboard (doc 08 §3, left column). */
export interface AdminDashboard extends DashboardMeta {
  kpis: AdminKpis;
  /** Last 30 days, oldest first. */
  attendanceTrend: AttendanceTrendPoint[];
  departmentHeadcount: DepartmentHeadcount[];
  leaveByType: LeaveByType[];
  leaveUtilization: LeaveUtilization[];
  absenteesToday: AbsenteeRow[];
  /** Latest audit entries. */
  recentActivity: AuditLog[];
}
