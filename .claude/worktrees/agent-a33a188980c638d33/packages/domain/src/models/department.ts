import type { RecordStatus } from '../enums/people';
import type { DepartmentId } from '../ids';
import type { DepartmentRef, EmployeeRef, Timestamps, Versioned } from './common';

export interface Department extends Versioned, Timestamps {
  id: DepartmentId;
  code: string;
  name: string;
  description: string | null;
  parent: DepartmentRef | null;
  head: EmployeeRef | null;
  /** Active + on-notice employees in the department. */
  memberCount: number;
  status: RecordStatus;
}
