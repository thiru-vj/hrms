import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigationState, resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { DesignationsPage } from '.';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  resetNavigation('/designations');
  adapter = await createTestMockAdapter();
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey) {
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(<DesignationsPage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('DesignationsPage', () => {
  it('lists designations by seniority, read-only for staff', async () => {
    await renderAs('staff');
    const table = await screen.findByRole('table', { name: 'Designations' });
    await within(table).findByText('Head of People');
    const titles = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('td')?.textContent);
    expect(titles).toEqual([
      'Head of People',
      'Engineering Lead',
      'Accountant',
      'Software Engineer',
    ]);
    expect(screen.queryByRole('button', { name: /new designation/i })).not.toBeInTheDocument();
  });

  it('admin creates a designation under a parent and sees it in the hierarchy', async () => {
    const user = userEvent.setup();
    await renderAs('admin');
    await screen.findByText('Head of People');
    await user.click(screen.getByRole('button', { name: /new designation/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Code'), 'int');
    await user.type(within(dialog).getByLabelText('Title'), 'Intern');
    await user.click(within(dialog).getByRole('combobox', { name: 'Reports into' }));
    await user.click(await screen.findByRole('option', { name: /Software Engineer/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => {
      expect(adapter.db.get('designations').find((d) => d.code === 'INT')?.parent?.code).toBe(
        'SWE',
      );
    });
  });

  it('renders the hierarchy view', async () => {
    navigationState.search = 'view=tree';
    await renderAs('manager');
    const tree = await screen.findByRole('list', { name: 'Designation hierarchy' });
    expect(within(tree).getByText('Head of People')).toBeInTheDocument();
    expect(within(tree).getAllByText(/Level \d/)).toHaveLength(4);
  });
});
