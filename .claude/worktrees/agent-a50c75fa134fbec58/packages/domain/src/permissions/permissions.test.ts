import { describe, expect, it } from 'vitest';
import { DomainError, isDomainError } from '../errors';
import { can, canAll, canAny, hasRole } from './can';
import { PERMISSIONS, isPermission } from './permissions';
import { ROLE_PERMISSIONS, permissionsFor } from './role-permissions';

describe('permission matrix (doc 07 §1)', () => {
  it('has the 31 documented permissions', () => {
    expect(PERMISSIONS).toHaveLength(31);
    expect(new Set(PERMISSIONS).size).toBe(31);
    expect(isPermission('leave:approve')).toBe(true);
    expect(isPermission('leave:approve:all')).toBe(false);
  });

  it('MANAGER ⊇ STAFF and ADMIN has everything', () => {
    for (const p of ROLE_PERMISSIONS.STAFF) expect(ROLE_PERMISSIONS.MANAGER).toContain(p);
    expect(ROLE_PERMISSIONS.ADMIN).toEqual(PERMISSIONS);
  });

  it.each([
    ['employee:read:self', true, true, true],
    ['employee:read:team', true, true, false],
    ['employee:read:any', true, false, false],
    ['department:read', true, true, true],
    ['department:manage', true, false, false],
    ['attendance:self', true, true, true],
    ['attendance:correction:review', true, true, false],
    ['attendance:read:any', true, false, false],
    ['leave:apply', true, true, true],
    ['leave:approve', true, true, false],
    ['leave:balance:adjust', true, false, false],
    ['report:read:team', true, true, false],
    ['report:read:any', true, false, false],
    ['audit:read', true, false, false],
    ['settings:manage', true, false, false],
  ] as const)('%s: admin=%s manager=%s staff=%s', (permission, admin, manager, staff) => {
    expect(ROLE_PERMISSIONS.ADMIN.includes(permission)).toBe(admin);
    expect(ROLE_PERMISSIONS.MANAGER.includes(permission)).toBe(manager);
    expect(ROLE_PERMISSIONS.STAFF.includes(permission)).toBe(staff);
  });

  it('permissionsFor unions roles in matrix order without duplicates', () => {
    expect(permissionsFor([])).toEqual([]);
    expect(permissionsFor(['STAFF', 'MANAGER'])).toEqual(permissionsFor(['MANAGER']));
    expect(permissionsFor(['MANAGER', 'ADMIN'])).toEqual(PERMISSIONS);
    const staff = permissionsFor(['STAFF']);
    expect(staff).toEqual(PERMISSIONS.filter((p) => staff.includes(p)));
  });
});

describe('can / canAny / canAll / hasRole', () => {
  const manager = { roles: ['MANAGER' as const], permissions: permissionsFor(['MANAGER']) };
  it('checks permissions, tolerating missing users', () => {
    expect(can(manager, 'leave:approve')).toBe(true);
    expect(can(manager, 'audit:read')).toBe(false);
    expect(can(null, 'leave:apply')).toBe(false);
    expect(can(undefined, 'leave:apply')).toBe(false);
    expect(canAny(manager, ['audit:read', 'leave:approve'])).toBe(true);
    expect(canAny(manager, [])).toBe(false);
    expect(canAll(manager, ['leave:apply', 'leave:approve'])).toBe(true);
    expect(canAll(manager, ['leave:apply', 'audit:read'])).toBe(false);
    expect(hasRole(manager, 'MANAGER')).toBe(true);
    expect(hasRole(null, 'ADMIN')).toBe(false);
  });
});

describe('DomainError', () => {
  it('carries code, field, details and cause', () => {
    const cause = new Error('root');
    const err = new DomainError('LEAVE_OVERLAP', 'overlap', {
      field: 'startDate',
      details: { a: 1 },
      cause,
    });
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      name: 'DomainError',
      code: 'LEAVE_OVERLAP',
      field: 'startDate',
      details: { a: 1 },
    });
    expect(err.cause).toBe(cause);
    expect(isDomainError(err)).toBe(true);
  });

  it('isDomainError duck-types copies from another bundle', () => {
    const foreign = Object.assign(new Error('x'), { name: 'DomainError', code: 'NOT_FOUND' });
    expect(isDomainError(foreign)).toBe(true);
    expect(isDomainError(new Error('x'))).toBe(false);
    expect(isDomainError({ name: 'DomainError', code: 'X' })).toBe(false);
  });
});
