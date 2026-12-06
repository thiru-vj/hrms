/**
 * Test factories (`@hrms/mock-data/factories`). Each builder returns a valid, plain object
 * with sensible defaults; pass overrides for the fields a test cares about.
 *
 * Builders that need unique ids use a module counter; call `resetFactorySequence()` in a
 * `beforeEach` when a test asserts on generated ids.
 */
import {
  ApprovalStepStatus,
  ApproverType,
  AttendanceSource,
  AttendanceStatus,
  EmploymentStatus,
  EmploymentType,
  LeaveSession,
  LeaveStatus,
  Role,
  Weekday,
  asApprovalStepId,
  asAttendanceRecordId,
  asEmployeeId,
  asLeaveRequestId,
  asUserId,
  formatEmployeeCode,
} from '@hrms/domain';
import type { AttendanceRecord, IsoDate, LeaveRequest, TimeZone } from '@hrms/domain';
import type { DemoDataset, EmployeeRow } from '../dataset';
import { ADMIN_PERSONA, MANAGER_PERSONA, STAFF_PERSONA } from '../personas';
import { departmentRef } from '../seed/departments';
import { designationRef } from '../seed/designations';
import { DEMO_ROSTER } from '../seed/employees';
import { buildDemoDataset } from '../seed/generate';
import { DEMO_EMAIL_DOMAIN, GENERAL_SCHEDULE_ID } from '../seed/organization';
import { leaveTypeRef } from '../seed/leave';
import { seq } from '../seed/refs';
import { scheduleRef } from '../seed/schedules';

let counter = 0;
const next = () => (counter += 1);

/** Restart the id counter used by the builders. */
export function resetFactorySequence(): void {
  counter = 0;
}

/** An ACTIVE, full-time Engineering employee reporting to Sam Patel. */
export function buildEmployee(overrides: Partial<EmployeeRow> = {}): EmployeeRow {
  const n = next();
  const firstName = overrides.firstName ?? 'Test';
  const lastName = overrides.lastName ?? `Person${n}`;
  const at = '2026-01-05T04:30:00.000Z';
  return {
    id: asEmployeeId(seq('emp-test', n, 4)),
    employeeCode: formatEmployeeCode(9000 + n),
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    workEmail: `${firstName}.${lastName}@${DEMO_EMAIL_DOMAIN}`.toLowerCase(),
    avatarUrl: null,
    department: departmentRef('eng'),
    designation: designationRef('se'),
    manager: {
      id: MANAGER_PERSONA.employeeId,
      employeeCode: 'EMP-00010',
      fullName: MANAGER_PERSONA.displayName,
      avatarUrl: null,
    },
    employmentType: EmploymentType.FULL_TIME,
    employmentStatus: EmploymentStatus.ACTIVE,
    dateOfJoining: '2026-01-05',
    phone: null,
    personalEmail: null,
    dateOfBirth: null,
    gender: null,
    address: null,
    emergencyContact: null,
    dateOfExit: null,
    timeZone: null,
    userId: asUserId(seq('usr-test', n, 4)),
    roles: [Role.STAFF],
    workSchedule: scheduleRef('general'),
    version: 1,
    createdAt: at,
    updatedAt: at,
    ...overrides,
  };
}

/**
 * A one-day Casual leave for Jordan Lee, PENDING at Sam Patel's (manager) step, with a
 * waiting admin step.
 */
export function buildLeaveRequest(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  const n = next();
  const id = asLeaveRequestId(seq('lr-test', n, 4));
  const at = '2026-12-04T05:00:00.000Z';
  return {
    id,
    employee: {
      id: STAFF_PERSONA.employeeId,
      employeeCode: 'EMP-00030',
      fullName: STAFF_PERSONA.displayName,
      avatarUrl: null,
    },
    leaveType: leaveTypeRef('CASUAL'),
    startDate: '2026-12-14',
    endDate: '2026-12-14',
    startSession: LeaveSession.FULL,
    endSession: LeaveSession.FULL,
    totalDays: 1,
    reason: 'Personal errands.',
    status: LeaveStatus.PENDING,
    currentStep: 1,
    approvalSteps: [
      {
        id: asApprovalStepId(`${id}-s1`),
        stepOrder: 1,
        approverType: ApproverType.REPORTING_MANAGER,
        assignedApprover: {
          userId: MANAGER_PERSONA.userId,
          employeeId: MANAGER_PERSONA.employeeId,
          name: MANAGER_PERSONA.displayName,
        },
        status: ApprovalStepStatus.PENDING,
        actedBy: null,
        actedAt: null,
        comment: null,
        override: false,
      },
      {
        id: asApprovalStepId(`${id}-s2`),
        stepOrder: 2,
        approverType: ApproverType.ORG_ADMIN,
        assignedApprover: null,
        status: ApprovalStepStatus.WAITING,
        actedBy: null,
        actedAt: null,
        comment: null,
        override: false,
      },
    ],
    submittedAt: at,
    decidedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    version: 1,
    createdAt: at,
    updatedAt: at,
    ...overrides,
  };
}

/**
 * An on-time PRESENT day for Jordan Lee on the General schedule in Asia/Kolkata
 * (09:25 → 18:40 local). Override the times together with the evaluation fields.
 */
export function buildAttendanceRecord(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  const n = next();
  return {
    id: asAttendanceRecordId(seq('att-test', n, 4)),
    employeeId: STAFF_PERSONA.employeeId,
    workDate: '2026-12-04',
    checkInAt: '2026-12-04T03:55:00.000Z',
    checkOutAt: '2026-12-04T13:10:00.000Z',
    zoneId: 'Asia/Kolkata',
    schedule: {
      scheduleId: GENERAL_SCHEDULE_ID,
      name: 'General',
      startTime: '09:30',
      endTime: '18:30',
      graceMinutes: 10,
      workingDays: [
        Weekday.MONDAY,
        Weekday.TUESDAY,
        Weekday.WEDNESDAY,
        Weekday.THURSDAY,
        Weekday.FRIDAY,
      ],
    },
    source: AttendanceSource.WEB,
    workedMinutes: 555,
    lateMinutes: 0,
    earlyDepartureMinutes: 0,
    missingCheckout: false,
    status: AttendanceStatus.PRESENT,
    version: 1,
    ...overrides,
  };
}

/** The seven people of the small dataset: the three personas plus the CEO, Taylor, Nadia and Mei. */
const SMALL_ROSTER_KEYS = new Set([
  'elena-vasquez',
  ADMIN_PERSONA.employeeId.slice(4),
  'taylor-brooks',
  'nadia-okafor',
  MANAGER_PERSONA.employeeId.slice(4),
  STAFF_PERSONA.employeeId.slice(4),
  'mei-tanaka',
]);
const SMALL_ROSTER = DEMO_ROSTER.filter((r) =>
  SMALL_ROSTER_KEYS.has(`${r.first}-${r.last}`.toLowerCase()),
);

export interface BuildDatasetOptions {
  seed?: number;
  today?: IsoDate;
  timeZone?: TimeZone;
  /** Collections to replace (shallow). */
  overrides?: Partial<DemoDataset>;
}

/**
 * A small but complete dataset (7 people, both persona roles, a few leave requests and
 * attendance) built by the same pipeline as the demo. Fast enough for unit tests.
 */
export function buildDataset(options: BuildDatasetOptions = {}): DemoDataset {
  const dataset = buildDemoDataset(
    {
      seed: options.seed ?? 1,
      today: options.today ?? '2026-12-05',
      timeZone: options.timeZone ?? 'UTC',
    },
    SMALL_ROSTER,
  );
  return { ...dataset, ...options.overrides };
}
