import type {
  AttendanceRecord,
  AuditLog,
  CompanySettings,
  CorrectionRequest,
  Department,
  Designation,
  Employee,
  Holiday,
  IsoDate,
  IsoInstant,
  LeaveBalance,
  LeaveBalanceTransaction,
  LeavePolicy,
  LeaveRequest,
  LeaveType,
  Notification,
  Organization,
  ScheduleAssignment,
  Session,
  TimeZone,
  User,
  UserId,
  WorkSchedule,
} from '@hrms/domain';

/** Bump when the stored shape changes; the mock adapter discards older snapshots (B07). */
export const DEMO_DATASET_SCHEMA_VERSION = 1;

/**
 * Stored employee row. `directReportCount` and `effectiveTimeZone` are derived by the
 * adapter on read, so they are not persisted.
 */
export type EmployeeRow = Omit<Employee, 'directReportCount' | 'effectiveTimeZone'>;

/** A notification belongs to one recipient. */
export interface NotificationRow extends Notification {
  recipientUserId: UserId;
}

/** A signed-in device. `current` is computed per request, so it is not stored. */
export interface SessionRow extends Omit<Session, 'current'> {
  userId: UserId;
  revokedAt: IsoInstant | null;
}

/** Monotonic counters (e.g. `employeeCode` → next `EMP-#####` value). */
export interface DemoSequences {
  employeeCode: number;
  [name: string]: number;
}

export interface DemoDatasetMeta {
  schemaVersion: number;
  seed: number;
  /** The "today" the dataset was generated for; dates are relative to it. */
  generatedFor: IsoDate;
  /** Organization time zone the data was generated in. */
  timeZone: TimeZone;
}

/**
 * The whole demo organization as plain, JSON-serializable collections. The mock adapter
 * (B08+) keeps this in a StorageDriver and treats it as its database.
 */
export interface DemoDataset {
  meta: DemoDatasetMeta;
  organization: Organization;
  settings: CompanySettings;
  users: User[];
  employees: EmployeeRow[];
  departments: Department[];
  designations: Designation[];
  schedules: WorkSchedule[];
  scheduleAssignments: ScheduleAssignment[];
  holidays: Holiday[];
  attendance: AttendanceRecord[];
  corrections: CorrectionRequest[];
  leaveTypes: LeaveType[];
  leavePolicies: LeavePolicy[];
  leaveBalances: LeaveBalance[];
  /** Append-only balance ledger; replaying it reproduces `leaveBalances`. */
  leaveLedger: LeaveBalanceTransaction[];
  leaveRequests: LeaveRequest[];
  notifications: NotificationRow[];
  auditLogs: AuditLog[];
  sessions: SessionRow[];
  sequences: DemoSequences;
}

/** Collection keys holding arrays (handy for generic storage code and tests). */
export const DEMO_COLLECTIONS = [
  'users',
  'employees',
  'departments',
  'designations',
  'schedules',
  'scheduleAssignments',
  'holidays',
  'attendance',
  'corrections',
  'leaveTypes',
  'leavePolicies',
  'leaveBalances',
  'leaveLedger',
  'leaveRequests',
  'notifications',
  'auditLogs',
  'sessions',
] as const satisfies readonly (keyof DemoDataset)[];

export type DemoCollection = (typeof DEMO_COLLECTIONS)[number];

export interface GenerateDemoDatasetOptions {
  seed: number;
  today: IsoDate;
  timeZone: TimeZone;
}
