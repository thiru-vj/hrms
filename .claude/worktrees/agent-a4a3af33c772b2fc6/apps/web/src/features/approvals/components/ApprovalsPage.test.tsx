import {
  FIXTURE_LEAVE_IDS,
  FIXTURE_NOW,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MyLeavePage } from '@/features/leave';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { ApprovalsPage } from './ApprovalsPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(FIXTURE_NOW));
  resetNavigation('/approvals');
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(createLeaveFixture()),
  });
});

afterEach(() => {
  adapter.dispose();
  vi.useRealTimers();
});

async function renderAs(persona: PersonaKey, ui = <ApprovalsPage />) {
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(ui, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

async function jordanApplies() {
  await adapter.services.auth.loginAsPersona('staff');
  return adapter.services.leave.apply({
    leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
    startDate: '2026-12-14',
    endDate: '2026-12-15',
    startSession: 'FULL',
    endSession: 'FULL',
    reason: 'Family visit.',
  });
}

async function approveFirstRow(user: ReturnType<typeof userEvent.setup>) {
  const table = await screen.findByRole('table', { name: 'Pending approvals' });
  await user.click(await within(table).findByText('Jordan Lee'));
  const panel = await screen.findByRole('dialog', { name: 'Review leave request' });
  await user.click(await within(panel).findByRole('button', { name: 'Approve' }));
  const confirm = await screen.findByRole('alertdialog', { name: 'Approve this request?' });
  await user.click(within(confirm).getByRole('button', { name: 'Approve' }));
  expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
}

describe('ApprovalsPage', () => {
  it('Staff applies → Manager approves → Admin approves → Staff sees APPROVED, balance deducted', async () => {
    await jordanApplies();
    const user = userEvent.setup();

    // Manager (Sam): queue, review panel with balance + team overlap, approve.
    const sam = await renderAs('manager');
    const table = await screen.findByRole('table', { name: 'Pending approvals' });
    await user.click(await within(table).findByText('Jordan Lee'));
    const panel = await screen.findByRole('dialog', { name: 'Review leave request' });
    expect(await within(panel).findByText(/Casual Leave balance/)).toBeInTheDocument();
    expect(within(panel).getByText('Nobody else on the team is away then.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await approveFirstRow(user);
    sam.unmount();

    // Admin (Alex): final step.
    const alex = await renderAs('admin');
    await approveFirstRow(user);
    alex.unmount();

    // Staff (Jordan): APPROVED, Casual 12 → 10.
    await renderAs('staff', <MyLeavePage />);
    const mine = await screen.findByRole('table', { name: 'My leave requests' });
    expect(await within(mine).findByText('Approved')).toBeInTheDocument();
    const card = (
      await screen.findByText('Casual Leave', { selector: '[data-slot="card-title"]' })
    ).closest('[data-slot="card"]');
    await waitFor(() => {
      expect(card?.querySelector('p')?.textContent).toMatch(/^10/);
    });
    expect(
      adapter.db
        .get('leaveBalances')
        .find((b) => b.id === FIXTURE_LEAVE_IDS.balance('emp-jordan-lee', 'CASUAL')),
    ).toMatchObject({ used: 2, pending: 0 });
  });

  it('reject requires a comment', async () => {
    await jordanApplies();
    const user = userEvent.setup();
    await renderAs('manager');
    const table = await screen.findByRole('table', { name: 'Pending approvals' });
    await user.click(await within(table).findByText('Jordan Lee'));
    const panel = await screen.findByRole('dialog', { name: 'Review leave request' });
    await user.click(await within(panel).findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reject this request?' });
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await within(dialog).findByText('Enter a comment.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Comment'), 'Release week.');
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    expect(adapter.db.get('leaveRequests')[0]).toMatchObject({ status: 'REJECTED' });
  });

  it('shows the empty queue and the history tab', async () => {
    const user = userEvent.setup();
    await renderAs('manager');
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'History' }));
    const { router } = await import('@/test/next-navigation-mock');
    expect(router.replace).toHaveBeenCalledWith('/approvals?tab=history', { scroll: false });
  });
});
