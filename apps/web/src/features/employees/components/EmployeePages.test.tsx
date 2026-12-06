import { FIXTURE_IDS, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { EditEmployeePage } from './EditEmployeePage';
import { EmployeeDetailPage } from './EmployeeDetailPage';
import { NewEmployeePage } from './NewEmployeePage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

const E = FIXTURE_IDS.employees;
let adapter: TestMockAdapter;

beforeEach(async () => {
  adapter = await createTestMockAdapter();
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey, ui: ReactElement, pathname = '/employees') {
  resetNavigation(pathname);
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(ui, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('EmployeeDetailPage', () => {
  it('shows the profile with lifecycle actions for admins', async () => {
    await renderAs('admin', <EmployeeDetailPage employeeId={E.staff} />);
    expect(await screen.findByRole('heading', { name: 'Jordan Lee' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Reporting line' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Edit/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Deactivate/ })).toBeInTheDocument();
  });

  it('Manager sees a direct report read-only', async () => {
    await renderAs('manager', <EmployeeDetailPage employeeId={E.staff} />);
    expect(await screen.findByRole('heading', { name: 'Jordan Lee' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Edit/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Deactivate/ })).not.toBeInTheDocument();
  });

  it('deactivation asks for a reason and an exit date', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <EmployeeDetailPage employeeId={E.rileyChen} />);
    await user.click(await screen.findByRole('button', { name: /Deactivate/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate Riley Chen?' });
    expect(within(dialog).getByLabelText<HTMLInputElement>('Exit date').value).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(within(dialog).getByText('Enter a reason.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Reason'), 'Moved abroad');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => {
      expect(adapter.db.findById('employees', E.rileyChen)?.employmentStatus).toBe('INACTIVE');
    });
    expect(await screen.findByRole('button', { name: /Reactivate/ })).toBeInTheDocument();
  });
});

describe('NewEmployeePage', () => {
  async function fillRequired(user: ReturnType<typeof userEvent.setup>, email: string) {
    await user.type(await screen.findByLabelText('First name'), 'Avery');
    await user.type(screen.getByLabelText('Last name'), 'Quinn');
    await user.type(screen.getByLabelText('Work email'), email);
  }

  it('maps a duplicate work email onto the field', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <NewEmployeePage />, '/employees/new');
    await fillRequired(user, 'jordan.lee@lumenworks.demo');
    await user.click(screen.getByRole('button', { name: 'Create employee' }));
    expect(
      await screen.findByText('Another employee already uses this work email.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Work email')).toHaveAttribute('aria-invalid', 'true');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('creates the employee with the next code and opens it', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <NewEmployeePage />, '/employees/new');
    await fillRequired(user, 'avery.quinn@lumenworks.demo');
    await user.click(screen.getByRole('button', { name: 'Create employee' }));
    await waitFor(() => {
      expect(router.push).toHaveBeenCalled();
    });
    const created = adapter.db.data.employees.find((e) => e.workEmail.startsWith('avery'));
    expect(created?.employeeCode).toBe('EMP-00008');
    expect(router.push).toHaveBeenCalledWith(`/employees/${created?.id ?? ''}`);
  });
});

describe('EditEmployeePage', () => {
  it('a stale edit shows a conflict with a reload option', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <EditEmployeePage employeeId={E.caseyDiaz} />);
    const phone = await screen.findByLabelText('Phone');
    // Someone else saves in the meantime.
    adapter.db.update('employees', E.caseyDiaz, { phone: '+91 90000 00000' });
    await user.type(phone, '+91 98765 43210');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Someone else changed this employee/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reload latest/ }));
    await waitFor(() => {
      expect(screen.getByLabelText('Phone')).toHaveValue('+91 90000 00000');
    });
    expect(screen.queryByText(/Someone else changed this employee/)).not.toBeInTheDocument();
  });
});
