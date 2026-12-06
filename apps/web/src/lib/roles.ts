import type { BadgeTone } from '@hrms/ui-web';
import type { Role } from '@hrms/domain';

const ROLE_LABELS: Record<Role, string> = { ADMIN: 'Admin', MANAGER: 'Manager', STAFF: 'Staff' };
const ROLE_TONES: Record<Role, BadgeTone> = {
  ADMIN: 'primary',
  MANAGER: 'success',
  STAFF: 'neutral',
};
/** Highest first. */
const ROLE_ORDER: readonly Role[] = ['ADMIN', 'MANAGER', 'STAFF'];

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role];
}

export function roleTone(role: Role): BadgeTone {
  return ROLE_TONES[role];
}

/** The role to show for a user with several (the broadest one). */
export function primaryRole(roles: readonly Role[]): Role | null {
  return ROLE_ORDER.find((role) => roles.includes(role)) ?? null;
}
