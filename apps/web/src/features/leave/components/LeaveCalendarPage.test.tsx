import {
  FIXTURE_LEAVE_IDS,
  FIXTURE_NOW,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { asSessionId, asUserId } from '@hrms/domain';
import type { PersonaKey } from '@hrms/domain';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { LeaveCalendarPage, monthGrid, weekdayHeaders } from './LeaveCalendarPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

const SPAN = {
  leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
  startDate: '2026-12-14',
  endDate: '2026-12-15',
  startSession: 'FULL',
  endSession: 'FULL',
  reason: 'Away.',
} as const;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(FIXTURE_NOW));
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(createLeaveFixture()),
  });
  await adapter.ctx.session.signIn({
    userId: asUserId('usr-riley-chen'),
    sessionId: asSessionId('ses-riley'),
  });
  await adapter.services.leave.apply(SPAN);
  await adapter.services.auth.loginAsPersona('staff');
  await adapter.services.leave.apply({ ...SPAN, startDate: '2026-12-16', endDate: '2026-12-16' });
});

afterEach(() => {
  adapter.dispose();
  vi.useRealTimers();
});

async function renderAs(persona: PersonaKey, search = 'month=2026-12') {
  resetNavigation('/leave/calendar', search);
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(<LeaveCalendarPage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('monthGrid', () => {
  it('spans whole Monday–Sunday weeks', () => {
    const grid = monthGrid('2026-12');
    expect(grid.from).toBe('2026-11-30');
    expect(grid.to).toBe('2027-01-03');
    expect(grid.days).toHaveLength(35);
  });

  it('starts weeks on the company weekStartsOn', () => {
    // Sunday-first: Sun 29 Nov 2026 → Sat 2 Jan 2027.
    const sunday = monthGrid('2026-12', 7);
    expect(sunday.from).toBe('2026-11-29');
    expect(sunday.to).toBe('2027-01-02');
    expect(sunday.days).toHaveLength(35);
    expect(weekdayHeaders(7)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    // A month starting on the week start needs no leading days.
    expect(monthGrid('2026-12', 2).from).toBe('2026-12-01');
  });
});

describe('LeaveCalendarPage', () => {
  it('follows the company week start (Sunday)', async () => {
    adapter.db.setSingleton('settings', { ...adapter.db.data.settings, weekStartsOn: 7 });
    await renderAs('staff');
    const grid = await screen.findByRole('table', { name: 'Leave calendar month' });
    const headers = await within(grid).findAllByRole('columnheader');
    await vi.waitFor(() => {
      expect(within(grid).getAllByRole('columnheader')[0]).toHaveTextContent('Sun');
    });
    expect(headers).toHaveLength(7);
  });

  it('manager sees the team month with holidays and can switch scope / view', async () => {
    const user = userEvent.setup();
    await renderAs('manager');
    const grid = await screen.findByRole('table', { name: 'Leave calendar month' });
    expect((await within(grid).findAllByText('Riley Chen')).length).toBe(2);
    expect(within(grid).getAllByText('Jordan Lee')).toHaveLength(1);
    expect(within(grid).getByText('Christmas Day')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Scope' }));
    const options = (await screen.findAllByRole('option')).map((o) => o.textContent);
    expect(options).toEqual(['Just me', 'My team']);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('tab', { name: 'List' }));
    expect(router.replace).toHaveBeenCalledWith('/leave/calendar?month=2026-12&view=list', {
      scroll: false,
    });
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(router.replace).toHaveBeenCalledWith('/leave/calendar?month=2027-01', {
      scroll: false,
    });
  });

  it('staff only sees their own leave, in the list view', async () => {
    await renderAs('staff', 'month=2026-12&view=list');
    const list = await screen.findByRole('list', { name: 'Leave this month' });
    expect(within(list).getByText('Jordan Lee')).toBeInTheDocument();
    expect(within(list).queryByText('Riley Chen')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Scope' })).not.toBeInTheDocument();
    expect(screen.getByText(/Christmas Day/)).toBeInTheDocument();
  });

  it('shows an empty month', async () => {
    await renderAs('staff', 'month=2027-03&view=list');
    expect(await screen.findByText('Nobody is away this month')).toBeInTheDocument();
  });
});
