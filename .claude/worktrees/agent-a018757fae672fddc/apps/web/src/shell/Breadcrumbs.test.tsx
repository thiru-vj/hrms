import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { buildBreadcrumbs } from './breadcrumb-trail';
import { BreadcrumbProvider, Breadcrumbs, useBreadcrumbLabel } from './Breadcrumbs';

const pathname = vi.hoisted(() => ({ current: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

describe('buildBreadcrumbs', () => {
  it('labels navigation destinations from navigation.ts', () => {
    expect(buildBreadcrumbs('/attendance/team')).toEqual([
      { href: '/attendance', label: 'My attendance', isCurrent: false, isLink: true },
      { href: '/attendance/team', label: 'Team attendance', isCurrent: true, isLink: false },
    ]);
  });

  it('labels grouping segments without linking them', () => {
    expect(buildBreadcrumbs('/settings/leave-types')).toEqual([
      { href: '/settings', label: 'Settings', isCurrent: false, isLink: false },
      { href: '/settings/leave-types', label: 'Leave types', isCurrent: true, isLink: false },
    ]);
  });

  it('links detail pages below a list and applies overrides', () => {
    const crumbs = buildBreadcrumbs('/employees/emp%2042/edit', {
      '/employees/emp%2042': 'Ada Lovelace',
    });
    expect(crumbs.map(({ label, isLink }) => [label, isLink])).toEqual([
      ['Employees', true],
      ['Ada Lovelace', true],
      ['Edit', false],
    ]);
  });

  it('decodes and humanizes unknown segments', () => {
    expect(buildBreadcrumbs('/reports/leave-balance').map((crumb) => crumb.label)).toEqual([
      'Reports',
      'Leave balance',
    ]);
    expect(buildBreadcrumbs('/employees/EMP%2001')[1]?.label).toBe('EMP 01');
    expect(buildBreadcrumbs('/')).toEqual([]);
  });
});

function EmployeeName({ name }: { name: string | undefined }) {
  useBreadcrumbLabel(name);
  return null;
}

describe('Breadcrumbs', () => {
  it('renders links and marks the current page', () => {
    pathname.current = '/departments/dep-7';
    render(<Breadcrumbs />);

    expect(screen.getByRole('navigation', { name: 'breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Departments' })).toHaveAttribute(
      'href',
      '/departments',
    );
    expect(screen.getByText('dep-7')).toHaveAttribute('aria-current', 'page');
  });

  it('lets a detail page override its label', () => {
    pathname.current = '/employees/emp-1';
    const { rerender } = render(
      <BreadcrumbProvider>
        <Breadcrumbs />
        <EmployeeName name={undefined} />
      </BreadcrumbProvider>,
    );
    expect(screen.getByText('emp-1')).toHaveAttribute('aria-current', 'page');

    rerender(
      <BreadcrumbProvider>
        <Breadcrumbs />
        <EmployeeName name="Ada Lovelace" />
      </BreadcrumbProvider>,
    );
    expect(screen.getByText('Ada Lovelace')).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('emp-1')).not.toBeInTheDocument();
  });
});
