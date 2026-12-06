import {
  FIXTURE_LEAVE_IDS,
  FIXTURE_NOW,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { MyLeavePage } from './MyLeavePage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(FIXTURE_NOW));
  resetNavigation('/leave');
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(createLeaveFixture()),
  });
  await adapter.services.auth.loginAsPersona('staff');
});

afterEach(() => {
  adapter.dispose();
  vi.useRealTimers();
});

function render() {
  return renderWithServices(<MyLeavePage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

async function casualAvailable(): Promise<string | null> {
  const card = (
    await screen.findByText('Casual Leave', { selector: '[data-slot="card-title"]' })
  ).closest('[data-slot="card"]');
  return card?.querySelector('p')?.textContent ?? null;
}

describe('MyLeavePage', () => {
  it('shows balances and an empty request list', async () => {
    render();
    expect(await screen.findByRole('heading', { name: 'My leave' })).toBeInTheDocument();
    await waitFor(async () => {
      expect(await casualAvailable()).toContain('12');
    });
    expect(await screen.findByText('No leave requests yet')).toBeInTheDocument();
  });

  it('applies with a live preview; the request and the reserved balance show up', async () => {
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Apply for leave' }));
    const drawer = await screen.findByRole('dialog', { name: 'Apply for leave' });

    await user.click(within(drawer).getByRole('combobox', { name: 'Leave type' }));
    await user.click(await screen.findByRole('option', { name: 'Casual Leave' }));
    fireEvent.change(within(drawer).getByLabelText('From'), { target: { value: '2026-12-14' } });
    fireEvent.change(within(drawer).getByLabelText('To'), { target: { value: '2026-12-15' } });
    await waitFor(() => {
      expect(within(drawer).getByTestId('preview-days')).toHaveTextContent('2 days');
    });
    expect(within(drawer).getByTestId('preview-after')).toHaveTextContent('10');

    await user.type(within(drawer).getByLabelText('Reason'), 'Family visit.');
    await user.click(within(drawer).getByRole('button', { name: 'Submit request' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Apply for leave' })).not.toBeInTheDocument();
    });
    const table = await screen.findByRole('table', { name: 'My leave requests' });
    expect(await within(table).findByText('Pending')).toBeInTheDocument();
    await waitFor(async () => {
      expect(await casualAvailable()).toMatch(/^10/);
    });
    const stored = adapter.db.get('leaveRequests');
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ leaveType: { id: FIXTURE_LEAVE_IDS.types.casual } });
  });

  it('blocks submitting when the preview has a blocking warning', async () => {
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: 'Apply for leave' }));
    const drawer = await screen.findByRole('dialog', { name: 'Apply for leave' });
    await user.click(within(drawer).getByRole('combobox', { name: 'Leave type' }));
    await user.click(await screen.findByRole('option', { name: 'Casual Leave' }));
    fireEvent.change(within(drawer).getByLabelText('From'), { target: { value: '2026-12-14' } });
    fireEvent.change(within(drawer).getByLabelText('To'), { target: { value: '2026-12-18' } });
    expect(await within(drawer).findByText(/at most 3 consecutive/)).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Submit request' })).toBeDisabled();
  });

  it('cancels a pending request and releases the days', async () => {
    await adapter.services.leave.apply({
      leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
      startDate: '2026-12-14',
      endDate: '2026-12-15',
      startSession: 'FULL',
      endSession: 'FULL',
      reason: 'Trip.',
    });
    const user = userEvent.setup();
    render();
    await user.click(await screen.findByRole('button', { name: /Actions for Casual Leave/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Cancel request' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel this leave request?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel request' }));
    const table = await screen.findByRole('table', { name: 'My leave requests' });
    expect(await within(table).findByText('Cancelled')).toBeInTheDocument();
    await waitFor(async () => {
      expect(await casualAvailable()).toMatch(/^12/);
    });
  });
});
