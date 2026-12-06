import { FIXTURE_IDS, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigationState, resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { DepartmentDetail, DepartmentsPage } from '.';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  resetNavigation('/departments');
  adapter = await createTestMockAdapter();
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey, ui: React.ReactElement) {
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(ui, { createServicesForMode: () => Promise.resolve(adapter.services) });
}

describe('DepartmentsPage', () => {
  it('lists departments with head and member count; staff cannot manage', async () => {
    await renderAs('staff', <DepartmentsPage />);
    const table = await screen.findByRole('table', { name: 'Departments' });
    const row = (await within(table).findByText('Engineering')).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText('Sam Patel')).toBeInTheDocument();
    expect(within(row as HTMLElement).getByText('5')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new department/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /actions for/i })).not.toBeInTheDocument();
  });

  it('admin creates a department through the drawer', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <DepartmentsPage />);
    await screen.findByText('Engineering');
    await user.click(screen.getByRole('button', { name: /new department/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Code'), 'ops');
    await user.type(within(dialog).getByLabelText('Name'), 'Operations');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => {
      expect(adapter.db.get('departments').some((d) => d.code === 'OPS')).toBe(true);
    });
    expect(await screen.findByText('Operations')).toBeInTheDocument();
  });

  it('shows the server field error for a duplicate code', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <DepartmentsPage />);
    await screen.findByText('Engineering');
    await user.click(screen.getByRole('button', { name: /new department/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Code'), 'ENG');
    await user.type(within(dialog).getByLabelText('Name'), 'Engineering 2');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(
      await within(dialog).findByText('A department with this code already exists.'),
    ).toBeInTheDocument();
  });

  it('renders the hierarchy tree from ?view=tree', async () => {
    await adapter.services.auth.loginAsPersona('admin');
    await adapter.services.departments.create({
      code: 'PLAT',
      name: 'Platform',
      description: null,
      parentId: FIXTURE_IDS.departments.engineering,
      headEmployeeId: null,
    });
    navigationState.search = 'view=tree';
    await renderAs('admin', <DepartmentsPage />);
    const tree = await screen.findByRole('list', { name: 'Department hierarchy' });
    const engineering = within(tree).getByRole('link', { name: 'Engineering' }).closest('li');
    expect(
      within(engineering as HTMLElement).getByRole('link', { name: 'Platform' }),
    ).toBeInTheDocument();
  });

  it('switching the view writes it to the URL', async () => {
    const user = userEvent.setup();
    await renderAs('staff', <DepartmentsPage />);
    await screen.findByText('Engineering');
    await user.click(screen.getByRole('button', { name: 'Tree' }));
    expect(router.replace).toHaveBeenCalledWith('/departments?view=tree', { scroll: false });
  });
});

describe('DepartmentDetail', () => {
  it('shows the overview and members', async () => {
    resetNavigation(`/departments/${FIXTURE_IDS.departments.engineering}`);
    await renderAs(
      'manager',
      <DepartmentDetail departmentId={FIXTURE_IDS.departments.engineering} />,
    );
    expect(
      await screen.findByRole('heading', { name: 'Engineering', level: 1 }),
    ).toBeInTheDocument();
    const members = await screen.findByRole('table', { name: 'Members of Engineering' });
    expect(await within(members).findByText('Jordan Lee')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /deactivate/i })).not.toBeInTheDocument();
  });

  it('admin sees why a department with members cannot be deactivated', async () => {
    const user = userEvent.setup();
    await renderAs(
      'admin',
      <DepartmentDetail departmentId={FIXTURE_IDS.departments.engineering} />,
    );
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/5 active members/);
  });

  it('shows not found for an unknown department', async () => {
    await renderAs('staff', <DepartmentDetail departmentId="dep-missing" />);
    expect(await screen.findByText('We couldn’t find that')).toBeInTheDocument();
  });
});
