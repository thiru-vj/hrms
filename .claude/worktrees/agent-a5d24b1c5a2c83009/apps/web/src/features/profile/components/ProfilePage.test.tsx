import { FIXTURE_IDS, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { ProfilePage } from './ProfilePage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  adapter = await createTestMockAdapter();
  await adapter.services.auth.loginAsPersona('staff');
});

afterEach(() => {
  adapter.dispose();
});

function renderProfile(search = '') {
  resetNavigation('/profile', search);
  return renderWithServices(<ProfilePage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('ProfilePage', () => {
  it('shows my details on the overview tab', async () => {
    renderProfile();
    expect(await screen.findByText('Jordan Lee')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('jordan.lee@lumenworks.demo')).toBeInTheDocument();
    expect(screen.getByText('Sam Patel')).toBeInTheDocument();
  });

  it('edits only the allow-listed fields and saves them', async () => {
    const user = userEvent.setup();
    renderProfile('tab=edit');
    const form = await screen.findByRole('form', { name: 'Edit profile' });
    expect(within(form).queryByLabelText('Work email')).not.toBeInTheDocument();
    expect(within(form).queryByLabelText('First name')).not.toBeInTheDocument();

    await user.type(within(form).getByLabelText('Phone'), '+91 98765 43210');
    await user.type(within(form).getByLabelText('Contact name'), 'Pat Lee');
    await user.click(within(form).getByRole('button', { name: 'Save profile' }));
    // A started emergency contact needs every field.
    expect(await within(form).findAllByText('This field is required.')).not.toHaveLength(0);

    await user.type(within(form).getByLabelText('Relationship'), 'Parent');
    await user.type(within(form).getByLabelText('Contact phone'), '+91 91234 56789');
    await user.click(within(form).getByRole('button', { name: 'Save profile' }));
    await waitFor(() => {
      expect(adapter.db.findById('employees', FIXTURE_IDS.employees.staff)).toMatchObject({
        phone: '+91 98765 43210',
        emergencyContact: { name: 'Pat Lee', relationship: 'Parent', phone: '+91 91234 56789' },
        address: null,
      });
    });
  });

  it('security tab lists this device and validates a new password', async () => {
    const user = userEvent.setup();
    renderProfile('tab=security');
    expect(await screen.findByText('This device')).toBeInTheDocument();
    const form = screen.getByRole('form', { name: 'Change password' });
    await user.type(within(form).getByLabelText('Current password'), 'old-one');
    await user.type(within(form).getByLabelText('New password'), 'short');
    await user.type(within(form).getByLabelText('Confirm new password'), 'short');
    await user.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(await within(form).findByText('Use at least 12 characters.')).toBeInTheDocument();
  });
});
