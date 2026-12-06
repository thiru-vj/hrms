import type {
  Address,
  DepartmentId,
  DepartmentRef,
  DesignationId,
  DesignationRef,
  EmergencyContact,
  Employee,
  EmployeeId,
  EmployeeSummary,
  EmploymentStatus,
  EmploymentType,
  Gender,
  IsoDate,
  Role,
  WorkScheduleId,
  WorkScheduleRef,
} from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';
import type { VersionInput } from './shared';

export type EmployeeSortField =
  | 'employeeCode'
  | 'firstName'
  | 'lastName'
  | 'workEmail'
  | 'department'
  | 'designation'
  | 'employmentType'
  | 'employmentStatus'
  | 'dateOfJoining';

/**
 * `GET /employees`. Scope is enforced by the adapter: admin → everyone,
 * manager → direct reports only, staff → `forbidden`.
 */
export interface EmployeeListQuery extends ListQuery<EmployeeSortField> {
  /** Free text over name, code and work email. */
  q?: string;
  departmentId?: DepartmentId;
  designationId?: DesignationId;
  status?: EmploymentStatus;
  employmentType?: EmploymentType;
  managerId?: EmployeeId;
}

/** `POST /employees`. Optional data is `null`, never omitted. */
export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  workEmail: string;
  personalEmail: string | null;
  phone: string | null;
  dateOfBirth: IsoDate | null;
  gender: Gender | null;
  address: Address | null;
  emergencyContact: EmergencyContact | null;
  departmentId: DepartmentId | null;
  designationId: DesignationId | null;
  reportingManagerId: EmployeeId | null;
  employmentType: EmploymentType;
  dateOfJoining: IsoDate;
  /** `null` → organization zone. */
  timeZone: string | null;
  workScheduleId: WorkScheduleId | null;
  /** Login roles for the user account created with the employee. */
  roles: Role[];
}

/**
 * `PUT /employees/{id}` (full replacement + version). Manager and roles have their own
 * endpoints; status changes go through activate / deactivate.
 */
export interface UpdateEmployeeInput
  extends
    Omit<CreateEmployeeInput, 'reportingManagerId' | 'roles' | 'workScheduleId'>,
    VersionInput {}

export interface DeactivateEmployeeInput extends VersionInput {
  /** Last working day. */
  exitDate: IsoDate;
  /** `ON_NOTICE` until the exit date, `INACTIVE` / `TERMINATED` immediately. */
  status: Exclude<EmploymentStatus, 'ACTIVE'>;
  reason: string;
}

export interface AssignManagerInput extends VersionInput {
  /** `null` removes the manager. A cycle → `MANAGER_CYCLE`. */
  managerId: EmployeeId | null;
}

export interface AssignRolesInput extends VersionInput {
  roles: Role[];
}

/**
 * Options for the employee filters and form pickers (`GET /employees/lookups`): the active
 * departments, designations and work schedules, sorted by name. Kept on the employees port
 * so the directory and the employee form do not depend on the org-structure screens.
 */
export interface EmployeeLookups {
  departments: DepartmentRef[];
  designations: DesignationRef[];
  schedules: WorkScheduleRef[];
}

export interface EmployeeService {
  list(query: EmployeeListQuery): Promise<Page<EmployeeSummary>>;
  /** Outside the caller's scope → `not_found` (doc 05 §2). */
  get(id: EmployeeId): Promise<Employee>;
  /** Generates the next `EMP-xxxxx` code. Duplicate work email → `EMAIL_ALREADY_EXISTS`. */
  create(input: CreateEmployeeInput): Promise<Employee>;
  /** Stale version → `VERSION_CONFLICT`. */
  update(id: EmployeeId, input: UpdateEmployeeInput): Promise<Employee>;
  activate(id: EmployeeId, input: VersionInput): Promise<Employee>;
  deactivate(id: EmployeeId, input: DeactivateEmployeeInput): Promise<Employee>;
  /** `PUT /employees/{id}/manager`. */
  assignManager(id: EmployeeId, input: AssignManagerInput): Promise<Employee>;
  /** `PUT /employees/{id}/roles`. */
  assignRoles(id: EmployeeId, input: AssignRolesInput): Promise<Employee>;
  /** `GET /employees/{id}/team`: direct reports. */
  team(id: EmployeeId, query?: ListQuery<EmployeeSortField>): Promise<Page<EmployeeSummary>>;
  /** Filter and picker options (needs `employee:read:team`). */
  lookups(): Promise<EmployeeLookups>;
}
