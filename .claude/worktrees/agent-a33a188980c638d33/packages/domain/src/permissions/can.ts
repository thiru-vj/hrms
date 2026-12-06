import type { Role } from '../enums/people';
import type { Permission } from './permissions';

/** Anything that carries a permission set: `CurrentUser`, an actor, a session. */
export interface PermissionHolder {
  readonly permissions: readonly Permission[];
}

/** UX check: does the user hold `permission`? `null`/`undefined` users hold nothing. */
export function can(user: PermissionHolder | null | undefined, permission: Permission): boolean {
  return user?.permissions.includes(permission) ?? false;
}

/** `true` when the user holds at least one of `permissions`. */
export function canAny(
  user: PermissionHolder | null | undefined,
  permissions: readonly Permission[],
): boolean {
  return permissions.some((p) => can(user, p));
}

/** `true` when the user holds every one of `permissions`. */
export function canAll(
  user: PermissionHolder | null | undefined,
  permissions: readonly Permission[],
): boolean {
  return permissions.every((p) => can(user, p));
}

/** Role membership, for the few rules that are role-based by definition (the ORG_ADMIN approver pool). */
export function hasRole(
  user: { readonly roles: readonly Role[] } | null | undefined,
  role: Role,
): boolean {
  return user?.roles.includes(role) ?? false;
}
