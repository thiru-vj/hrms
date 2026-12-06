import { RecordStatus, asDesignationId } from '@hrms/domain';
import type { Designation, DesignationRef, IsoInstant } from '@hrms/domain';
import type { EmployeeRow } from '../dataset';
import { isCurrentEmployee } from './departments';

export type DesignationKey =
  | 'ceo'
  | 'hop'
  | 'dir'
  | 'engl'
  | 'mgr'
  | 'pm'
  | 'hrbp'
  | 'sse'
  | 'sdes'
  | 'sspec'
  | 'acct'
  | 'se'
  | 'des'
  | 'assoc'
  | 'intern';

interface DesignationDef {
  key: DesignationKey;
  code: string;
  title: string;
  level: number;
  parent: DesignationKey | null;
}

/** 15 designations in 4 levels (4 = most senior); each has a parent one or more levels up. */
export const DESIGNATION_DEFS: readonly DesignationDef[] = [
  { key: 'ceo', code: 'CEO', title: 'Chief Executive Officer', level: 4, parent: null },
  { key: 'hop', code: 'HOP', title: 'Head of People', level: 4, parent: 'ceo' },
  { key: 'dir', code: 'DIR', title: 'Director', level: 4, parent: 'ceo' },
  { key: 'engl', code: 'ENGL', title: 'Engineering Lead', level: 3, parent: 'dir' },
  { key: 'mgr', code: 'MGR', title: 'Manager', level: 3, parent: 'dir' },
  { key: 'pm', code: 'PM', title: 'Product Manager', level: 3, parent: 'dir' },
  { key: 'hrbp', code: 'HRBP', title: 'HR Business Partner', level: 3, parent: 'hop' },
  { key: 'sse', code: 'SSE', title: 'Senior Software Engineer', level: 2, parent: 'engl' },
  { key: 'sdes', code: 'SDES', title: 'Senior Designer', level: 2, parent: 'mgr' },
  { key: 'sspec', code: 'SSPEC', title: 'Senior Specialist', level: 2, parent: 'mgr' },
  { key: 'acct', code: 'ACCT', title: 'Accountant', level: 2, parent: 'mgr' },
  { key: 'se', code: 'SE', title: 'Software Engineer', level: 1, parent: 'sse' },
  { key: 'des', code: 'DES', title: 'Designer', level: 1, parent: 'sdes' },
  { key: 'assoc', code: 'ASSOC', title: 'Associate', level: 1, parent: 'sspec' },
  { key: 'intern', code: 'INTERN', title: 'Intern', level: 1, parent: 'sspec' },
];

const DEF_BY_KEY = new Map(DESIGNATION_DEFS.map((d) => [d.key, d]));

export function designationRef(key: DesignationKey): DesignationRef {
  const def = DEF_BY_KEY.get(key);
  if (!def) throw new Error(`Unknown designation ${key}`);
  return { id: asDesignationId(`dsg-${key}`), code: def.code, title: def.title, level: def.level };
}

export function buildDesignations(
  employees: readonly EmployeeRow[],
  createdAt: IsoInstant,
): Designation[] {
  return DESIGNATION_DEFS.map((def) => {
    const ref = designationRef(def.key);
    return {
      ...ref,
      parent: def.parent ? designationRef(def.parent) : null,
      employeeCount: employees.filter((e) => e.designation?.id === ref.id && isCurrentEmployee(e))
        .length,
      status: RecordStatus.ACTIVE,
      version: 1,
      createdAt,
      updatedAt: createdAt,
    };
  });
}
