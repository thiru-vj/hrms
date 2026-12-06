import type { EmploymentStatus, EmploymentType, Gender, Role } from '../enums/people';
import type { EmployeeId, IsoDate, TimeZone, UserId } from '../ids';
import type {
  Address,
  DepartmentRef,
  DesignationRef,
  EmergencyContact,
  EmployeeRef,
  Timestamps,
  Versioned,
  WorkScheduleRef,
} from './common';

/** Row shape for directories and pickers (`GET /employees`). */
export interface EmployeeSummary {
  id: EmployeeId;
  /** Human-facing code, e.g. `EMP-00042`. */
  employeeCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  workEmail: string;
  avatarUrl: string | null;
  department: DepartmentRef | null;
  designation: DesignationRef | null;
  manager: EmployeeRef | null;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  dateOfJoining: IsoDate;
}

/** Full employee profile (`GET /employees/{id}`, `/me` profile). */
export interface Employee extends EmployeeSummary, Versioned, Timestamps {
  phone: string | null;
  personalEmail: string | null;
  dateOfBirth: IsoDate | null;
  gender: Gender | null;
  address: Address | null;
  emergencyContact: EmergencyContact | null;
  dateOfExit: IsoDate | null;
  /** Own zone override; `null` → organization zone. */
  timeZone: TimeZone | null;
  /** The zone actually used for this employee. */
  effectiveTimeZone: TimeZone;
  userId: UserId | null;
  roles: Role[];
  directReportCount: number;
  workSchedule: WorkScheduleRef | null;
}

/** Fields an employee may edit on their own profile (B12 allow-list). */
export const SELF_EDITABLE_EMPLOYEE_FIELDS = [
  'phone',
  'personalEmail',
  'address',
  'emergencyContact',
] as const satisfies readonly (keyof Employee)[];
export type SelfEditableEmployeeField = (typeof SELF_EDITABLE_EMPLOYEE_FIELDS)[number];
