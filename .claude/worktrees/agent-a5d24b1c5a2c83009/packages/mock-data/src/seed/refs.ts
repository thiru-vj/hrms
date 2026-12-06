/** Small helpers that turn stored rows into the compact refs other models embed. */
import type { ActorRef, EmployeeRef, User } from '@hrms/domain';
import type { EmployeeRow } from '../dataset';

export function employeeRef(
  e: Pick<EmployeeRow, 'id' | 'employeeCode' | 'fullName' | 'avatarUrl'>,
): EmployeeRef {
  return { id: e.id, employeeCode: e.employeeCode, fullName: e.fullName, avatarUrl: e.avatarUrl };
}

export function actorRef(user: Pick<User, 'id' | 'employeeId' | 'displayName'>): ActorRef {
  return { userId: user.id, employeeId: user.employeeId, name: user.displayName };
}

/** `emp-jordan-lee` → `jordan-lee` (used to build readable child ids). */
export function shortId(id: string): string {
  const dash = id.indexOf('-');
  return dash === -1 ? id : id.slice(dash + 1);
}

/** Zero-padded sequence: `seq('lr', 7, 4)` → `lr-0007`. */
export function seq(prefix: string, n: number, width: number): string {
  return `${prefix}-${String(n).padStart(width, '0')}`;
}
