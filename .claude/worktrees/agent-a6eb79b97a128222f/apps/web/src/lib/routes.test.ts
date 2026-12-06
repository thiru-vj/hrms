import { describe, expect, it } from 'vitest';
import { routes } from './routes';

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
