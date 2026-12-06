import {
  FIXTURE_ORG_IDS,
  createFixtureDataset,
  createTestMockAdapter,
  fixtureOrgExtras,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { SchedulesPage } from '.';
import { describeWorkingDays, formatDuration, shiftMinutes } from './components/weekdays';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter | undefined;

async function renderPage(seedExtras = true) {
  resetNavigation('/settings/schedules');
  const current = await createTestMockAdapter(
    seedExtras ? { seed: () => createFixtureDataset(fixtureOrgExtras()) } : {},
  );
  adapter = current;
  await current.services.auth.loginAsPersona('admin');
  return renderWithServices(<SchedulesPage />, {
    createServicesForMode: () => Promise.resolve(current.services),
  });
}

beforeEach(() => {
  resetNavigation('/settings/schedules');
});

afterEach(() => {
  adapter?.dispose();
  adapter = undefined;
});

describe('weekday helpers', () => {
  it('describes days and shift lengths', () => {
    expect(describeWorkingDays([1, 2, 3, 4, 5])).toBe('Mon–Fri');
    expect(describeWorkingDays([1, 3, 5])).toBe('Mon, Wed, Fri');
    expect(formatDuration(shiftMinutes('22:00', '06:00'))).toBe('8 h');
    expect(formatDuration(shiftMinutes('09:30', '18:00'))).toBe('8 h 30 min');
  });
});

describe('SchedulesPage', () => {
  it('lists schedules with the default first', async () => {
    await renderPage();
    const list = await screen.findByRole('list', { name: 'Work schedules' });
    const items = list.querySelectorAll(':scope > li');
    expect(items[0]).toHaveTextContent('General');
    expect(items[0]).toHaveTextContent('Default');
    expect(items[0]).toHaveTextContent('7 employees');
    expect(items[1]).toHaveTextContent('Early');
  });

  it('shows an empty state without schedules', async () => {
    await renderPage(false);
    expect(await screen.findByText('No work schedules yet')).toBeInTheDocument();
  });

  it('makes another schedule the default', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(await screen.findByRole('button', { name: 'Make default' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Make default' }));
    await waitFor(() => {
      expect(adapter?.db.data.settings.defaultScheduleId).toBe(FIXTURE_ORG_IDS.schedules.early);
    });
  });

  it('creates a schedule with chosen working days', async () => {
    const user = userEvent.setup();
    await renderPage();
    await screen.findByRole('list', { name: 'Work schedules' });
    await user.click(screen.getByRole('button', { name: 'New schedule' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Weekend crew');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Monday' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Saturday' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => {
      expect(
        adapter?.db.get('schedules').find((s) => s.name === 'Weekend crew')?.workingDays,
      ).toEqual([2, 3, 4, 5, 6]);
    });
  });
});
