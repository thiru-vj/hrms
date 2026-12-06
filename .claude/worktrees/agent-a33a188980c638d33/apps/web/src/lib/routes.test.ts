import { describe, expect, it } from 'vitest';
import { isPublicPath, routes, safeNextPath } from './routes';

describe('routes', () => {
  it('builds dynamic paths with encoded segments', () => {
    expect(routes.employees.detail('emp_42')).toBe('/employees/emp_42');
    expect(routes.employees.edit('a/b c')).toBe('/employees/a%2Fb%20c/edit');
    expect(routes.departments.detail('dep-1')).toBe('/departments/dep-1');
    expect(routes.reports.detail('headcount')).toBe('/reports/headcount');
  });

  it('adds query parameters only when present', () => {
    expect(routes.login()).toBe('/login');
    expect(routes.login({ next: '/employees?page=2' })).toBe('/login?next=%2Femployees%3Fpage%3D2');
    expect(routes.resetPassword({ token: '' })).toBe('/reset-password');
    expect(routes.resetPassword({ token: 'abc' })).toBe('/reset-password?token=abc');
  });
});

describe('isPublicPath', () => {
  it.each([
    ['/login', true],
    ['/reset-password', true],
    ['/dashboard', false],
    ['/loginx', false],
  ])('%s → %s', (path, expected) => {
    expect(isPublicPath(path)).toBe(expected);
  });
});

describe('safeNextPath', () => {
  it.each([
    ['/employees?page=2', '/employees?page=2'],
    ['/audit-logs#top', '/audit-logs#top'],
    [null, '/dashboard'],
    ['', '/dashboard'],
    ['dashboard', '/dashboard'],
    ['https://evil.example/x', '/dashboard'],
    ['//evil.example/x', '/dashboard'],
    ['/\\evil.example', '/dashboard'],
    ['javascript:alert(1)', '/dashboard'],
    ['/login?next=/x', '/dashboard'],
  ])('%j → %s', (value, expected) => {
    expect(safeNextPath(value, routes.dashboard)).toBe(expected);
  });
});
