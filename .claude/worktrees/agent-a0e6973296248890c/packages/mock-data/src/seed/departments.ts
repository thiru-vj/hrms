import { EmploymentStatus, RecordStatus, asDepartmentId } from '@hrms/domain';
import type { Department, DepartmentRef, EmployeeId, IsoInstant } from '@hrms/domain';
import type { EmployeeRow } from '../dataset';
import { employeeRef } from './refs';

export type DepartmentKey = 'hr' | 'eng' | 'prd' | 'des' | 'sal' | 'mkt' | 'fin' | 'ops';

interface DepartmentDef {
  key: DepartmentKey;
  code: string;
  name: string;
  description: string;
}

export const DEPARTMENT_DEFS: readonly DepartmentDef[] = [
  {
    key: 'hr',
    code: 'HR',
    name: 'Human Resources',
    description: 'People operations, hiring, policies and employee experience.',
  },
  {
    key: 'eng',
    code: 'ENG',
    name: 'Engineering',
    description: 'Builds and runs the Lumen platform.',
  },
  {
    key: 'prd',
    code: 'PRD',
    name: 'Product',
    description: 'Product strategy, discovery and roadmaps.',
  },
  { key: 'des', code: 'DES', name: 'Design', description: 'Product, brand and research design.' },
  { key: 'sal', code: 'SAL', name: 'Sales', description: 'New business and account management.' },
  {
    key: 'mkt',
    code: 'MKT',
    name: 'Marketing',
    description: 'Brand, content, events and demand generation.',
  },
  { key: 'fin', code: 'FIN', name: 'Finance', description: 'Accounting, payroll and planning.' },
  {
    key: 'ops',
    code: 'OPS',
    name: 'Operations',
    description: 'Leadership, workplace and business operations.',
  },
];

const DEF_BY_KEY = new Map(DEPARTMENT_DEFS.map((d) => [d.key, d]));

export function departmentId(key: DepartmentKey) {
  return asDepartmentId(`dep-${key}`);
}

export function departmentRef(key: DepartmentKey): DepartmentRef {
  const def = DEF_BY_KEY.get(key);
  if (!def) throw new Error(`Unknown department ${key}`);
  return { id: departmentId(key), code: def.code, name: def.name };
}

/** Counts toward `memberCount` / `employeeCount`: active and on-notice employees. */
export function isCurrentEmployee(e: Pick<EmployeeRow, 'employmentStatus'>): boolean {
  return (
    e.employmentStatus === EmploymentStatus.ACTIVE ||
    e.employmentStatus === EmploymentStatus.ON_NOTICE
  );
}

export function buildDepartments(
  employees: readonly EmployeeRow[],
  heads: Readonly<Record<DepartmentKey, EmployeeId>>,
  createdAt: IsoInstant,
): Department[] {
  const byId = new Map(employees.map((e) => [e.id, e]));
  return DEPARTMENT_DEFS.map((def) => {
    const id = departmentId(def.key);
    const head = byId.get(heads[def.key]);
    return {
      id,
      code: def.code,
      name: def.name,
      description: def.description,
      parent: null,
      head: head ? employeeRef(head) : null,
      memberCount: employees.filter((e) => e.department?.id === id && isCurrentEmployee(e)).length,
      status: RecordStatus.ACTIVE,
      version: 1,
      createdAt,
      updatedAt: createdAt,
    };
  });
}
