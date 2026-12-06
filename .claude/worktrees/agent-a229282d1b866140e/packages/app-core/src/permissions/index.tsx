import { can, canAll, canAny } from '@hrms/domain';
import type { Permission } from '@hrms/domain';
import { useCallback } from 'react';
import type { ReactNode } from 'react';
import { useCurrentUser } from '../session/hooks';

/**
 * UX-only permission checks (doc 07 §5): they hide what the user cannot do. The adapter
 * enforces the real rules.
 */
export function usePermission(permission: Permission): boolean {
  return can(useCurrentUser(), permission);
}

/** A checker bound to the current user: `const can = useCan(); can('leave:approve')`. */
export function useCan(): (permission: Permission) => boolean {
  const user = useCurrentUser();
  return useCallback((permission: Permission) => can(user, permission), [user]);
}

export interface CanProps {
  /** One permission, or several (see `match`). */
  permission: Permission | readonly Permission[];
  /** With several permissions: need `all` (default) or `any`. */
  match?: 'all' | 'any';
  fallback?: ReactNode;
  children?: ReactNode;
}

/** Render `children` when the current user holds the permission(s), else `fallback`. */
export function Can({ permission, match = 'all', fallback = null, children }: CanProps) {
  const user = useCurrentUser();
  const list: readonly Permission[] = typeof permission === 'string' ? [permission] : permission;
  const allowed = match === 'any' ? canAny(user, list) : canAll(user, list);
  return <>{allowed ? children : fallback}</>;
}
