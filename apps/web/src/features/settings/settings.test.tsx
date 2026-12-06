import {
  FIXTURE_LEAVE_IDS,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { requiredPermissionForPath } from '@/shell/navigation';
import { CompanySettingsPage, LeavePoliciesPage, LeaveTypesPage, SettingsNav } from '.';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(createLeaveFixture()),
  });
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey, ui: ReactElement, pathname = '/settings/company') {
  resetNavigation(pathname);
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(ui, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('settings routes and navigation (B27)', () => {
  it('every settings section is admin-only', () => {
    expect(requiredPermissionForPath('/settings/company')).toBe('settings:manage');
    expect(requiredPermissionForPath('/settings/leave-types')).toBe('leave:policy:manage');
    expect(requiredPermissionForPath('/settings/leave-policies')).toBe('leave:policy:manage');
    expect(requiredPermissionForPath('/settings/schedules')).toBe('schedule:manage');
  });

  it('admin sees all four section tabs with the current one marked', async () => {
    await renderAs('admin', <SettingsNav />, '/settings/leave-types');
    const nav = await screen.findByRole('navigation', { name: 'Settings sections' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'Company',
      'Leave types',
      'Leave policies',
      'Work schedules',
    ]);
    expect(within(nav).getByRole('link', { name: 'Leave types' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Work schedules' })).toHaveAttribute(
      'href',
      '/settings/schedules',
    );
  });

  it('staff gets no settings tabs', async () => {
    await renderAs('staff', <SettingsNav />);
    // Wait for the session to settle, then expect nothing.
    await waitFor(() => {
      expect(screen.queryByRole('navigation', { name: 'Settings sections' })).toBeNull();
    });
  });
});

describe('CompanySettingsPage', () => {
  it('admin makes Friday a weekend day and saves', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <CompanySettingsPage />);
    const form = await screen.findByRole('form', { name: 'Company settings' });
    expect(within(form).getByLabelText('Company name')).toHaveValue('Lumen Works — Demo');
    expect(within(form).getByRole('combobox', { name: 'Time zone' })).toHaveTextContent(
      'Asia/Kolkata',
    );
    expect(await screen.findByText('Reporting manager')).toBeInTheDocument();

    await user.click(within(form).getByRole('checkbox', { name: 'Friday' }));
    expect(within(form).getByRole('status')).toHaveTextContent(/changes leave day counts/);
    await user.click(within(form).getByRole('button', { name: 'Save settings' }));

    await waitFor(() => {
      expect(adapter.db.data.settings.weekendDays).toEqual([5, 6, 7]);
    });
    expect(adapter.db.data.settings.workweek).toEqual([1, 2, 3, 4]);
  });

  it('refuses a week without working days', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <CompanySettingsPage />);
    const form = await screen.findByRole('form', { name: 'Company settings' });
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      await user.click(within(form).getByRole('checkbox', { name: day }));
    }
    await user.click(within(form).getByRole('button', { name: 'Save settings' }));
    expect(
      await within(form).findByText('At least one day must be a working day.'),
    ).toBeInTheDocument();
    expect(adapter.db.data.settings.version).toBe(1);
  });

  it('shows a version conflict and reloads the latest settings', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <CompanySettingsPage />);
    const form = await screen.findByRole('form', { name: 'Company settings' });
    // Another admin saves first.
    await adapter.services.settings.updateCompany({
      ...adapter.db.data.settings,
      name: 'Renamed elsewhere',
    });

    const name = within(form).getByLabelText('Company name');
    await user.clear(name);
    await user.type(name, 'My edit');
    await user.click(within(form).getByRole('button', { name: 'Save settings' }));
    const alert = await within(form).findByRole('alert');
    expect(alert).toHaveTextContent(/Someone else changed the company settings/);
    expect(adapter.db.data.settings.name).toBe('Renamed elsewhere');

    await user.click(within(alert).getByRole('button', { name: 'Reload latest' }));
    await waitFor(() => {
      expect(within(form).getByLabelText('Company name')).toHaveValue('Renamed elsewhere');
    });
    expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('LeaveTypesPage', () => {
  it('lists the types, creates one and deactivates one', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <LeaveTypesPage />, '/settings/leave-types');
    const table = await screen.findByRole('table', { name: 'Leave types' });
    expect(within(table).getByText('Casual Leave')).toBeInTheDocument();
    expect(within(table).getByText('Unpaid Leave')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New leave type' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Code'), 'study');
    await user.type(within(dialog).getByLabelText('Name'), 'Study Leave');
    await user.click(within(dialog).getByRole('switch', { name: 'Half days allowed' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => {
      expect(adapter.db.get('leaveTypes').find((t) => t.code === 'STUDY')).toMatchObject({
        name: 'Study Leave',
        allowHalfDay: false,
        status: 'ACTIVE',
      });
    });
    expect(await within(table).findByText('Study Leave')).toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: 'Deactivate Unpaid Leave' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => {
      expect(adapter.db.getById('leaveTypes', FIXTURE_LEAVE_IDS.types.unpaid).status).toBe(
        'INACTIVE',
      );
    });
    expect(
      await within(table).findByRole('button', { name: 'Activate Unpaid Leave' }),
    ).toBeInTheDocument();
  });

  it('shows a duplicate code on the field', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <LeaveTypesPage />, '/settings/leave-types');
    await screen.findByRole('table', { name: 'Leave types' });
    await user.click(screen.getByRole('button', { name: 'New leave type' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Code'), 'CASUAL');
    await user.type(within(dialog).getByLabelText('Name'), 'Another casual');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(
      await within(dialog).findByText('Another leave type already uses this code.'),
    ).toBeInTheDocument();
  });
});

describe('LeavePoliciesPage', () => {
  it('lists the policies and edits an entitlement', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <LeavePoliciesPage />, '/settings/leave-policies');
    const table = await screen.findByRole('table', { name: 'Leave policies' });
    expect(within(table).getByText('Casual Leave')).toBeInTheDocument();
    expect(within(table).getAllByText('In force')).toHaveLength(4);

    await user.click(within(table).getByRole('button', { name: /Edit Casual Leave policy/ }));
    const dialog = await screen.findByRole('dialog');
    const perYear = within(dialog).getByLabelText('Days per year');
    expect(perYear).toHaveValue(12);
    await user.clear(perYear);
    await user.type(perYear, '14');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(
        adapter.db
          .get('leavePolicies')
          .find((p) => p.leaveType.id === FIXTURE_LEAVE_IDS.types.casual)?.annualEntitlement,
      ).toBe(14);
    });
  });

  it('validates carry-forward against the entitlement', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <LeavePoliciesPage />, '/settings/leave-policies');
    const table = await screen.findByRole('table', { name: 'Leave policies' });
    await user.click(within(table).getByRole('button', { name: /Edit Sick Leave policy/ }));
    const dialog = await screen.findByRole('dialog');
    const carry = within(dialog).getByLabelText('Carry forward (max)');
    await user.clear(carry);
    await user.type(carry, '99');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText('Carry-forward cannot exceed the annual entitlement.'),
    ).toBeInTheDocument();
  });
});
