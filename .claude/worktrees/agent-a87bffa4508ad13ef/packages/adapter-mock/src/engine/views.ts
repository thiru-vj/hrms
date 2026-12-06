import type {
  CurrentUser,
  Employee,
  EmployeeRef,
  EmployeeSummary,
  PersonaKey,
  User,
} from '@hrms/domain';
import { permissionsFor } from '@hrms/domain';
import { DEMO_PERSONAS } from '@hrms/mock-data';
import type { DemoDataset, EmployeeRow } from '@hrms/mock-data';

/**
 * Row → model projections shared by several services. Feature-specific projections belong
 * in the feature's own service file (or a new `engine/views/<feature>.ts`), not here.
 */

export function toEmployeeRef(row: EmployeeRow): EmployeeRef {
  return {
    id: row.id,
    employeeCode: row.employeeCode,
    fullName: row.fullName,
    avatarUrl: row.avatarUrl,
  };
}

export function toEmployeeSummary(row: EmployeeRow): EmployeeSummary {
  return {
    id: row.id,
    employeeCode: row.employeeCode,
    firstName: row.firstName,
    lastName: row.lastName,
    fullName: row.fullName,
    workEmail: row.workEmail,
    avatarUrl: row.avatarUrl,
    department: row.department,
    designation: row.designation,
    manager: row.manager,
    employmentType: row.employmentType,
    employmentStatus: row.employmentStatus,
    dateOfJoining: row.dateOfJoining,
  };
}

/** Full employee model: adds the derived `directReportCount` and `effectiveTimeZone`. */
export function toEmployee(
  row: EmployeeRow,
  data: Pick<DemoDataset, 'employees' | 'organization'>,
): Employee {
  return {
    ...row,
    directReportCount: data.employees.filter(
      (e) =>
        e.manager?.id === row.id &&
        (e.employmentStatus === 'ACTIVE' || e.employmentStatus === 'ON_NOTICE'),
    ).length,
    effectiveTimeZone: row.timeZone ?? data.organization.timeZone,
  };
}

export function personaKeyOf(userId: string): PersonaKey | null {
  return DEMO_PERSONAS.find((p) => p.userId === userId)?.key ?? null;
}

/** `GET /me` shape for a user (permissions always derived from the role matrix). */
export function toCurrentUser(
  user: User,
  employee: EmployeeRow | null,
  data: Pick<DemoDataset, 'organization'>,
): CurrentUser {
  const org = data.organization;
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: employee?.avatarUrl ?? null,
    roles: [...user.roles],
    permissions: permissionsFor(user.roles),
    organization: { id: org.id, name: org.name, slug: org.slug, timeZone: org.timeZone },
    employee: employee ? toEmployeeSummary(employee) : null,
    timeZone: employee?.timeZone ?? org.timeZone,
    personaKey: personaKeyOf(user.id),
  };
}
