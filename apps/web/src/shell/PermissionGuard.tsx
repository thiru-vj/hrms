'use client';

import { useCan } from '@hrms/app-core';
import type { Permission } from '@hrms/domain';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ForbiddenScreen } from './ForbiddenScreen';
import { requiredPermissionForPath } from './navigation';

export interface PermissionGuardProps {
  /** Needed permission. Default: derived from the current path (`routePermissions`). */
  permission?: Permission | null;
  children?: ReactNode;
}

/**
 * Shows the 403 screen instead of `children` when the user lacks the page's permission.
 * The workspace layout wraps every page in it, so pages need no guard of their own; the
 * rules live next to the navigation (`shell/navigation.ts`). UX only: services enforce the
 * same permissions.
 */
export function PermissionGuard({ permission, children }: PermissionGuardProps) {
  const pathname = usePathname();
  const can = useCan();
  const required = permission === undefined ? requiredPermissionForPath(pathname) : permission;

  if (required !== null && !can(required)) return <ForbiddenScreen />;
  return <>{children}</>;
}
