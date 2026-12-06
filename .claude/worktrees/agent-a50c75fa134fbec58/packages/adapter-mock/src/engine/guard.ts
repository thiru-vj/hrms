import { AppError } from '@hrms/data-access';
import type { EmployeeId, Permission } from '@hrms/domain';
import type { MockDb } from '../db/mock-db';
import type { Actor } from './actor';

/** How much of the organization an actor may see for one kind of resource. */
export type Scope = 'self' | 'team' | 'org';

/** Permissions that grant each scope; `self` may be omitted when everyone has it. */
export interface ScopePermissions {
  self?: Permission;
  team?: Permission;
  any?: Permission;
}

export interface VisibilityPermissions {
  /** Lets a manager see resources of their direct reports. */
  teamPerm?: Permission;
  /** Lets the actor see every resource. */
  anyPerm?: Permission;
  /** Required to see your own resource (default: always allowed). */
  selfPerm?: Permission;
}

/** No session → `AppError('unauthenticated', 'UNAUTHENTICATED')`. */
export function requireActor(actor: Actor | null): Actor {
  if (!actor) throw new AppError('unauthenticated', 'UNAUTHENTICATED');
  return actor;
}

export function hasPermission(actor: Actor | null, permission: Permission): boolean {
  return actor?.permissions.includes(permission) ?? false;
}

/** Missing permission → `AppError('forbidden', 'FORBIDDEN')`. */
export function requirePermission(actor: Actor, permission: Permission): Actor {
  if (!hasPermission(actor, permission)) {
    throw new AppError('forbidden', 'FORBIDDEN', undefined, { details: { permission } });
  }
  return actor;
}

/**
 * The widest scope the actor holds: `org` (any) > `team` > `self`.
 * None of them → `forbidden`.
 */
export function scopeFor(actor: Actor, permissions: ScopePermissions): Scope {
  if (permissions.any && hasPermission(actor, permissions.any)) return 'org';
  if (permissions.team && hasPermission(actor, permissions.team)) return 'team';
  if (!permissions.self || hasPermission(actor, permissions.self)) return 'self';
  throw new AppError('forbidden', 'FORBIDDEN', undefined, {
    details: { permissions: Object.values(permissions) },
  });
}

/** Ids of the actor's active-or-not direct reports (the `team` scope). */
export function teamMemberIds(db: MockDb, actor: Actor): Set<EmployeeId> {
  const managerId = actor.employee?.id;
  if (!managerId) return new Set();
  return new Set(db.query('employees', (e) => e.manager?.id === managerId).map((e) => e.id));
}

/** Is `ownerEmployeeId` the actor's direct report? */
export function isTeamMember(db: MockDb, actor: Actor, ownerEmployeeId: EmployeeId): boolean {
  const managerId = actor.employee?.id;
  if (!managerId) return false;
  return db.findById('employees', ownerEmployeeId)?.manager?.id === managerId;
}

/**
 * Can the actor see a resource owned by `ownerEmployeeId` (`null` = no owner, org-level)?
 * Own resources are visible (with `selfPerm` when given), team resources with `teamPerm`
 * for direct reports, everything with `anyPerm`.
 */
export function isVisible(
  db: MockDb,
  actor: Actor,
  ownerEmployeeId: EmployeeId | null,
  permissions: VisibilityPermissions,
): boolean {
  if (permissions.anyPerm && hasPermission(actor, permissions.anyPerm)) return true;
  if (ownerEmployeeId === null) return false;
  if (ownerEmployeeId === actor.employee?.id) {
    return !permissions.selfPerm || hasPermission(actor, permissions.selfPerm);
  }
  return (
    permissions.teamPerm !== undefined &&
    hasPermission(actor, permissions.teamPerm) &&
    isTeamMember(db, actor, ownerEmployeeId)
  );
}

/**
 * Resources outside the actor's scope are reported as **not found** (doc 05 §2), never
 * forbidden, so their existence does not leak.
 */
export function requireVisible(
  db: MockDb,
  actor: Actor,
  ownerEmployeeId: EmployeeId | null,
  permissions: VisibilityPermissions,
): void {
  if (!isVisible(db, actor, ownerEmployeeId, permissions)) {
    throw new AppError('not_found', 'NOT_FOUND');
  }
}
