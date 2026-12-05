import { Role } from '../enums/people';
import { PERMISSIONS, Permission } from './permissions';

const STAFF: readonly Permission[] = [
  Permission.EMPLOYEE_READ_SELF,
  Permission.EMPLOYEE_UPDATE_SELF,
  Permission.DEPARTMENT_READ,
  Permission.DESIGNATION_READ,
  Permission.ATTENDANCE_SELF,
  Permission.LEAVE_APPLY,
  Permission.LEAVE_READ_SELF,
  Permission.LEAVE_CANCEL_SELF,
];

const MANAGER: readonly Permission[] = [
  ...STAFF,
  Permission.EMPLOYEE_READ_TEAM,
  Permission.ATTENDANCE_READ_TEAM,
  Permission.ATTENDANCE_CORRECTION_REVIEW,
  Permission.LEAVE_APPROVE,
  Permission.LEAVE_READ_TEAM,
  Permission.REPORT_READ_TEAM,
];

/**
 * Role → permission matrix (doc 07 §1). MANAGER ⊇ STAFF; ADMIN has every permission.
 * Lives in code in v1; a `role_permissions` table can replace it without touching call sites.
 */
export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = {
  [Role.STAFF]: STAFF,
  [Role.MANAGER]: MANAGER,
  [Role.ADMIN]: PERMISSIONS,
};

/** Union of the permissions of `roles`, in {@link PERMISSIONS} order, without duplicates. */
export function permissionsFor(roles: readonly Role[]): Permission[] {
  const granted = new Set<Permission>(roles.flatMap((role) => ROLE_PERMISSIONS[role]));
  return PERMISSIONS.filter((p) => granted.has(p));
}
