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
  /** The five most recently submitted requests. */
  recentRequests: LeaveRequest[];
  /** All of the viewer's PENDING requests. */
  pendingRequestCount: number;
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
  /** Attendance corrections waiting for this reviewer (the corrections review queue). */
  pendingCorrections: number;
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
  /** The Monday–Sunday week containing `date`. */
  week: { from: IsoDate; to: IsoDate };
  /** Leave (approved + pending) overlapping `week`, in the leave calendar's `team` scope. */
  offThisWeek: LeaveCalendarEntry[];
  /** Team attendance over the 14 calendar days before today, working days only, oldest first. */
  attendanceTrend: AttendanceTrendPoint[];
}

export interface AdminKpis {
  /** Every employee record, whatever its status. */
  totalEmployees: number;
  /** `ACTIVE` employees. */
  activeEmployees: number;
  /** `ON_NOTICE` employees (still employed). */
  onNoticeEmployees: number;
  /** `INACTIVE` + `TERMINATED` employees. */
  inactiveEmployees: number;
  /** Joined in the current calendar month. */
  joinersThisMonth: number;
  /** Exit date in the current calendar month. */
  leaversThisMonth: number;
  presentToday: number;
  absentToday: number;
  onLeaveToday: number;
  /** Every PENDING leave request in the organization, at any step. */
  pendingLeave: number;
  /** PENDING requests waiting at the admin step (the caller's approval queue). */
  pendingAdminApprovals: number;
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
  /** Organization attendance board counts for today. */
  todayCounts: AttendanceCounts;
  /** The 30 calendar days before today, working days only, oldest first. */
  attendanceTrend: AttendanceTrendPoint[];
  departmentHeadcount: DepartmentHeadcount[];
  leaveByType: LeaveByType[];
  leaveUtilization: LeaveUtilization[];
  absenteesToday: AbsenteeRow[];
  /** Latest audit entries. */
  recentActivity: AuditLog[];
}
