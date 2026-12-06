import { DomainError } from '../../errors';
import type { EmployeeId } from '../../ids';

/** Look up an employee's reporting manager (`undefined` = unknown employee). */
export type ManagerLookup =
  | ReadonlyMap<EmployeeId, EmployeeId | null>
  | ((employeeId: EmployeeId) => EmployeeId | null | undefined);

/**
 * `true` when making `managerId` the manager of `employeeId` would create a reporting cycle
 * (A→B→A), including an employee managing themselves. `null` manager never cycles.
 */
export function wouldCreateManagerCycle(
  employeeId: EmployeeId,
  managerId: EmployeeId | null,
  managerOf: ManagerLookup,
): boolean {
  const lookup =
    typeof managerOf === 'function' ? managerOf : (id: EmployeeId) => managerOf.get(id);
  const seen = new Set<EmployeeId>();
  let current: EmployeeId | null | undefined = managerId;
  while (current != null) {
    if (current === employeeId) return true;
    if (seen.has(current)) return false; // pre-existing cycle elsewhere; not caused by this change
    seen.add(current);
    current = lookup(current);
  }
  return false;
}

/** Throws `MANAGER_CYCLE` (field `reportingManagerId`) when {@link wouldCreateManagerCycle}. */
export function assertNoManagerCycle(
  employeeId: EmployeeId,
  managerId: EmployeeId | null,
  managerOf: ManagerLookup,
): void {
  if (wouldCreateManagerCycle(employeeId, managerId, managerOf)) {
    throw new DomainError(
      'MANAGER_CYCLE',
      'This manager reports (directly or indirectly) to the employee.',
      { field: 'reportingManagerId' },
    );
  }
}

export const EMPLOYEE_CODE_PREFIX = 'EMP-';
const EMPLOYEE_CODE_RE = /^EMP-(\d{5,})$/;

/** `42` → `EMP-00042`. */
export function formatEmployeeCode(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new DomainError('VALIDATION_ERROR', 'Employee sequence must be a positive integer.');
  }
  return `${EMPLOYEE_CODE_PREFIX}${String(sequence).padStart(5, '0')}`;
}

/** `EMP-00042` → `42`; `null` for anything else. */
export function parseEmployeeCode(code: string): number | null {
  const match = EMPLOYEE_CODE_RE.exec(code);
  return match ? Number(match[1]) : null;
}

/**
 * Allocate the next code from an `employee_sequences.next_value` style counter.
 * @returns the code and the counter value to store.
 */
export function nextEmployeeCode(nextValue: number): { code: string; nextValue: number } {
  return { code: formatEmployeeCode(nextValue), nextValue: nextValue + 1 };
}

/** Next code after the highest existing `EMP-xxxxx` code. */
export function nextEmployeeCodeAfter(existingCodes: Iterable<string>): string {
  let max = 0;
  for (const code of existingCodes) max = Math.max(max, parseEmployeeCode(code) ?? 0);
  return formatEmployeeCode(max + 1);
}

/** "Jordan" + "Lee" → "Jordan Lee". */
export function fullName(firstName: string, lastName: string): string {
  return [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
}

/** "Jordan Lee" → "JL"; one word → its first letter. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}
