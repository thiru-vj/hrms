import type {
  Department,
  DepartmentId,
  EmployeeId,
  EmployeeRef,
  EmployeeSummary,
  EmploymentStatus,
  RecordStatus,
} from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';
import type { EmployeeSortField } from './employee.service';
import type { VersionInput } from './shared';

export type DepartmentSortField = 'code' | 'name' | 'memberCount' | 'status';

export interface DepartmentListQuery extends ListQuery<DepartmentSortField> {
  q?: string;
  status?: RecordStatus;
  parentId?: DepartmentId;
}

export interface DepartmentMembersQuery extends ListQuery<EmployeeSortField> {
  q?: string;
  status?: EmploymentStatus;
}

export interface CreateDepartmentInput {
  code: string;
  name: string;
  description: string | null;
  parentId: DepartmentId | null;
  /** Must be an active employee (`EMPLOYEE_INACTIVE`). */
  headEmployeeId: EmployeeId | null;
}

export interface UpdateDepartmentInput extends CreateDepartmentInput, VersionInput {}

export interface AssignHeadInput extends VersionInput {
  headEmployeeId: EmployeeId | null;
}

/** Readable by everyone (`department:read`); writes need `department:manage`. */
export interface DepartmentService {
  list(query: DepartmentListQuery): Promise<Page<Department>>;
  /** Every department, unpaged (pickers, tree views). */
  listAll(filter?: { status?: RecordStatus }): Promise<Department[]>;
  get(id: DepartmentId): Promise<Department>;
  create(input: CreateDepartmentInput): Promise<Department>;
  update(id: DepartmentId, input: UpdateDepartmentInput): Promise<Department>;
  /** Active members → `DEPARTMENT_HAS_ACTIVE_MEMBERS` (conflict). */
  deactivate(id: DepartmentId, input: VersionInput): Promise<Department>;
  activate(id: DepartmentId, input: VersionInput): Promise<Department>;
  /** `PUT /departments/{id}/head`. */
  assignHead(id: DepartmentId, input: AssignHeadInput): Promise<Department>;
  /** `GET /departments/{id}/employees`. */
  listMembers(id: DepartmentId, query: DepartmentMembersQuery): Promise<Page<EmployeeSummary>>;
  /**
   * Active employees eligible as department head, for the head picker (needs
   * `department:manage`). Matches name, employee code or work email; sorted by name.
   * Kept on this port so the picker does not depend on the employee directory.
   */
  headCandidates(query?: HeadCandidatesQuery): Promise<EmployeeRef[]>;
}

export interface HeadCandidatesQuery {
  q?: string;
  /** Default 20, at most 100. */
  limit?: number;
}
