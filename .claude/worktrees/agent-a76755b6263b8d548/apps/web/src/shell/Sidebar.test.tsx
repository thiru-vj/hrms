import { TooltipProvider } from '@hrms/ui-web';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_GROUPS, groupNavigation, navigation } from './navigation';
import { Sidebar, SidebarToggle, findActiveNavId } from './Sidebar';
import { SIDEBAR_COLLAPSED_STORAGE_KEY } from './sidebar-state';

const pathname = vi.hoisted(() => ({ current: '/dashboard' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

const sections = groupNavigation(navigation);

function renderSidebar() {
  return render(
    <TooltipProvider>
      <SidebarToggle onOpenMobile={() => undefined} />
      <Sidebar sections={sections} />
    </TooltipProvider>,
  );
}

describe('Sidebar', () => {
  beforeEach(() => {
    pathname.current = '/dashboard';
  });

  it('renders every navigation group with its items', () => {
    renderSidebar();
    const nav = screen.getByRole('navigation', { name: 'Main' });

    for (const group of NAV_GROUPS) {
      expect(within(nav).getByRole('group', { name: group })).toBeInTheDocument();
    }
    expect(within(nav).getAllByRole('link')).toHaveLength(navigation.length);
    expect(
      within(within(nav).getByRole('group', { name: 'People' })).getByRole('link', {
        name: 'Employees',
      }),
    ).toHaveAttribute('href', '/employees');
  });

  it('highlights only the most specific matching route', () => {
    pathname.current = '/attendance/team';
    renderSidebar();

    const team = screen.getByRole('link', { name: 'Team attendance' });
    expect(team).toHaveAttribute('aria-current', 'page');
    expect(team).toHaveClass('bg-primary-soft', 'text-primary');
    expect(screen.getByRole('link', { name: 'My attendance' })).not.toHaveAttribute('aria-current');
  });

  it('highlights the list item on its detail pages', () => {
    expect(findActiveNavId(sections, '/employees/emp-1/edit')).toBe('employees');
    expect(findActiveNavId(sections, '/employeesx')).toBeNull();
  });

  it('collapses to an icon rail and persists the choice', async () => {
    const user = userEvent.setup();
    const { unmount } = renderSidebar();
    expect(screen.getByRole('complementary')).toHaveAttribute('data-collapsed', 'false');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));

    expect(screen.getByRole('complementary')).toHaveAttribute('data-collapsed', 'true');
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)).toBe('true');
    // Labels stay available to assistive tech in the icon rail.
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();

    unmount();
    renderSidebar();

    expect(screen.getByRole('complementary')).toHaveAttribute('data-collapsed', 'true');
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByRole('complementary')).toHaveAttribute('data-collapsed', 'false');
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)).toBe('false');
  });
});
