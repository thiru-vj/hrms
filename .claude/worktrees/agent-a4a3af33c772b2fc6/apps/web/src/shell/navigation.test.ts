import { describe, expect, it } from 'vitest';
import { NAV_GROUPS, groupNavigation, navigation, requiredPermissionForPath } from './navigation';

describe('navigation', () => {
  it('has unique ids and hrefs', () => {
    expect(new Set(navigation.map((item) => item.id)).size).toBe(navigation.length);
    expect(new Set(navigation.map((item) => item.href)).size).toBe(navigation.length);
  });

  it('uses permission names in the resource:action[:scope] format', () => {
    for (const item of navigation) {
      if (item.requiredPermission !== null) {
        expect(item.requiredPermission).toMatch(/^[a-z-]+:[a-z-]+(:[a-z-]+)?$/);
      }
    }
  });

  it('groups items in the configured group order', () => {
    const sections = groupNavigation(navigation);
    expect(sections.map((section) => section.group)).toEqual([...NAV_GROUPS]);
    expect(sections.flatMap((section) => section.items)).toHaveLength(navigation.length);
  });

  it('drops items the filter rejects and empty groups', () => {
    const sections = groupNavigation(navigation, (item) => item.requiredPermission === null);
    expect(sections.map((section) => section.group)).toEqual(['Overview', 'Time']);
  });
});

describe('requiredPermissionForPath', () => {
  it.each([
    ['/dashboard', null],
    ['/notifications', null],
    ['/forbidden', null],
    ['/audit-logs', 'audit:read'],
    ['/employees', 'employee:read:team'],
    ['/employees/emp-1', 'employee:read:team'],
    ['/employees/new', 'employee:create'],
    ['/employees/emp-1/edit', 'employee:update'],
    ['/attendance', 'attendance:self'],
    ['/attendance/organization', 'attendance:read:any'],
    ['/reports/leave-balances', 'report:read:team'],
    ['/settings/company', 'settings:manage'],
    ['/settings/unknown', null],
  ])('%s → %s', (path, permission) => {
    expect(requiredPermissionForPath(path)).toBe(permission);
  });
});
