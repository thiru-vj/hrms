import {
  FIXTURE_ORG_IDS,
  createFixtureDataset,
  createTestMockAdapter,
  fixtureOrgExtras,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigationState, resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { HolidaysPage } from '.';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  resetNavigation('/holidays');
  // The page's "current year" comes from the real clock; pin the year in the URL.
  navigationState.search = 'year=2026';
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(fixtureOrgExtras()),
  });
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey) {
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(<HolidaysPage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('HolidaysPage', () => {
  it('shows the year as a calendar and a list, read-only for staff', async () => {
    await renderAs('staff');
    const list = await screen.findByRole('table', { name: 'Holidays in 2026' });
    expect(within(list).getByText('Year-end Holiday')).toBeInTheDocument();
    expect(within(list).getByText('Community Day')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Dec 24, 2026: Year-end Holiday/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'December 2026' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add holiday/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('moves between years through the URL', async () => {
    const user = userEvent.setup();
    await renderAs('staff');
    await screen.findByRole('table', { name: 'Holidays in 2026' });
    await user.click(screen.getByRole('button', { name: 'Next year' }));
    expect(router.replace).toHaveBeenCalledWith(expect.stringMatching(/year=2027/), {
      scroll: false,
    });
  });

  it('shows an empty state for a year without holidays', async () => {
    navigationState.search = 'year=2030';
    await renderAs('manager');
    expect(await screen.findByText('No holidays in 2030')).toBeInTheDocument();
  });

  it('admin adds and deletes a holiday', async () => {
    const user = userEvent.setup();
    await renderAs('admin');
    await screen.findByRole('table', { name: 'Holidays in 2026' });
    await user.click(screen.getByRole('button', { name: /add holiday/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Winter Break');
    const date = within(dialog).getByLabelText('Date');
    await user.clear(date);
    await user.type(date, '2026-12-28');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    const list = await screen.findByRole('table', { name: 'Holidays in 2026' });
    expect(await within(list).findByText('Winter Break')).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: 'Delete Year-end Holiday' }));
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(adapter.db.findById('holidays', FIXTURE_ORG_IDS.holidays.yearEnd)).toBeUndefined();
    });
  });

  it('refuses a second holiday on the same date', async () => {
    const user = userEvent.setup();
    await renderAs('admin');
    await screen.findByRole('table', { name: 'Holidays in 2026' });
    await user.click(screen.getByRole('button', { name: /add holiday/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Dup');
    const date = within(dialog).getByLabelText('Date');
    await user.clear(date);
    await user.type(date, '2026-12-24');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));
    expect(
      await within(dialog).findByText('Year-end Holiday is already on this date.'),
    ).toBeInTheDocument();
  });
});
