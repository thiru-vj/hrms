import {
  FIXTURE_LEAVE_IDS,
  FIXTURE_NOW,
  createDashboardsFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { DashboardPage } from './components/DashboardPage';
import { formatDayLabel } from './lib/dashboard-format';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(FIXTURE_NOW));
  resetNavigation('/dashboard');
  adapter = await createTestMockAdapter({ seed: createDashboardsFixture });
  // Jordan applies (pending at Sam's step).
  await adapter.services.auth.loginAsPersona('staff');
  await adapter.services.leave.apply({
    leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
    startDate: '2026-12-09',
    endDate: '2026-12-10',
    startSession: 'FULL',
    endSession: 'FULL',
    reason: 'Family visit.',
  });
});

afterEach(() => {
  adapter.dispose();
  vi.useRealTimers();
});

async function renderAs(persona: PersonaKey) {
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(<DashboardPage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

/** The card whose heading is `name`. */
async function cardTitled(name: string): Promise<HTMLElement> {
  const heading = await screen.findByRole('heading', { name });
  const card = heading.closest<HTMLElement>('[data-slot="card"]');
  if (!card) throw new Error(`no card for ${name}`);
  return card;
}

/** The value text of a StatCard (the label's sibling paragraph). */
async function statValue(label: string): Promise<string | null> {
  const labelEl = await screen.findByText(label, { selector: 'p' });
  const card = labelEl.parentElement;
  if (!card) return null;
  await waitFor(() => {
    expect(within(card).queryByText(`Loading ${label}`)).not.toBeInTheDocument();
  });
  return labelEl.nextElementSibling?.textContent ?? null;
}

describe('DashboardPage', () => {
  it('staff: my day, month, balances, requests and holidays, without tabs', async () => {
    await renderAs('staff');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome back, Jordan' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /check in/i })).toBeInTheDocument();
    expect(await statValue('Late arrivals')).toBe('1');
    const requests = await cardTitled('Recent leave requests');
    expect(await within(requests).findByText('Casual Leave')).toBeInTheDocument();
    expect(within(requests).getByText('1 pending')).toBeInTheDocument();
    expect(await screen.findByText('Christmas Day')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View all: Upcoming holidays/ })).toHaveAttribute(
      'href',
      '/holidays',
    );
  });

  it('manager: team today, queues, who is off and the trend table', async () => {
    const user = userEvent.setup();
    await renderAs('manager');
    // Sam's highest dashboard is the team one; he can switch to his own day.
    const tabs = await screen.findByRole('tablist', { name: 'Dashboards' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['My team', 'My day']);
    expect(within(tabs).getByRole('tab', { name: 'My team' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await statValue('Present')).toBe('1');
    expect(await statValue('Late')).toBe('1');
    expect(await statValue('Pending approvals')).toBe('1');
    expect(await statValue('Pending corrections')).toBe('1');
    expect(screen.getByRole('link', { name: /Pending approvals/ })).toHaveAttribute(
      'href',
      '/approvals',
    );
    const off = await cardTitled("Who's off this week");
    expect(await within(off).findByText('Jordan Lee')).toBeInTheDocument();

    // The chart's table view carries the same numbers as text.
    const trend = screen.getByRole('figure', { name: /Team attendance, last two weeks/ });
    expect(trend).toBeInTheDocument();
    await user.click(screen.getByText('Show data table'));
    const table = screen.getByRole('table', { name: 'Team attendance, last two weeks' });
    expect(within(table).getAllByRole('row')).toHaveLength(10); // header + 9 working days

    await user.click(within(tabs).getByRole('tab', { name: 'My day' }));
    expect(router.replace).toHaveBeenCalledWith('/dashboard?view=staff', { scroll: false });
  });

  it('admin: headcount, today, approvals at the admin step, charts and activity', async () => {
    // Sam approves step 1 → the request waits at the admin step.
    await adapter.services.auth.loginAsPersona('manager');
    const [request] = (await adapter.services.approvals.pending({})).items;
    if (!request) throw new Error('expected a pending request');
    await adapter.services.leave.approve(request.id, { comment: null, version: request.version });

    await renderAs('admin');
    const tabs = await screen.findByRole('tablist', { name: 'Dashboards' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Organization', 'My team', 'My day']);
    expect(await statValue('Headcount')).toBe('7');
    expect(screen.getByText('5 active · 1 on notice · 1 inactive')).toBeInTheDocument();
    expect(await statValue('Joiners this month')).toBe('1');
    expect(await statValue('Pending approvals')).toBe('1');
    expect(screen.getByText('At the admin step · 1 pending in total')).toBeInTheDocument();
    expect(await statValue('Present today')).toBe('2');
    expect(
      screen.getByRole('figure', { name: /Department headcount: Engineering 4, Finance 1/ }),
    ).toBeInTheDocument();
    const activity = await cardTitled('Recent activity');
    expect(within(activity).getAllByRole('listitem')).toHaveLength(5);
    const absent = await cardTitled('Not in today');
    expect(within(absent).getAllByText('Not checked in')).toHaveLength(4);
  });

  it('honours ?view= when the user may see that dashboard', async () => {
    resetNavigation('/dashboard', 'view=staff');
    await renderAs('admin');
    const tabs = await screen.findByRole('tablist', { name: 'Dashboards' });
    expect(within(tabs).getByRole('tab', { name: 'My day' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('ignores a ?view= the user may not see', async () => {
    resetNavigation('/dashboard', 'view=admin');
    await renderAs('staff');
    expect(await screen.findByRole('button', { name: /check in/i })).toBeInTheDocument();
    expect(screen.queryByText('Headcount')).not.toBeInTheDocument();
  });
});

describe('formatDayLabel', () => {
  it('formats a calendar date as a short day', () => {
    expect(formatDayLabel('2026-12-03')).toBe('Dec 3');
  });
});
