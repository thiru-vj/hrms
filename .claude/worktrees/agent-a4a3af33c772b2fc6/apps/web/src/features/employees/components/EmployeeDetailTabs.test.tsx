import {
  FIXTURE_IDS,
  FIXTURE_LEAVE_IDS,
  FIXTURE_NOW,
  FIXTURE_SCHEDULE_ID,
  createAttendanceFixture,
  createLeaveFixture,
  createTestMockAdapter,
} from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { EmployeeDetailPage } from './EmployeeDetailPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

const E = FIXTURE_IDS.employees;
let adapter: TestMockAdapter;

beforeEach(async () => {
  // The tabs compute "today" from the real clock; pin it to the fixture's.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(FIXTURE_NOW));
  adapter = await createTestMockAdapter({
    seed: () => ({ ...createAttendanceFixture(), ...createLeaveFixture() }),
  });
  // Jordan has one pending casual leave.
  await adapter.services.auth.loginAsPersona('staff');
  await adapter.services.leave.apply({
    leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
    startDate: '2026-12-14',
    endDate: '2026-12-15',
    startSession: 'FULL',
    endSession: 'FULL',
    reason: 'Family visit.',
  });
});

afterEach(() => {
  adapter.dispose();
  vi.useRealTimers();
});

async function renderAs(persona: PersonaKey, tab: string, employeeId = E.staff) {
  resetNavigation(`/employees/${employeeId}`, `tab=${tab}`);
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(<EmployeeDetailPage employeeId={employeeId} />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('EmployeeDetailPage tabs (integration follow-ups)', () => {
  it('Attendance tab embeds the month stats and the calendar (admin)', async () => {
    await renderAs('admin', 'attendance');
    const calendar = await screen.findByRole('table', {
      name: "Jordan Lee's attendance for December 2026",
    });
    // Read-only: days are not buttons (no correction requests for someone else).
    expect(within(calendar).getByText(/December 1, 2026: Absent/)).toBeInTheDocument();
    expect(within(calendar).queryByRole('button')).not.toBeInTheDocument();
    expect(await screen.findByText('3 of 5 working days so far')).toBeInTheDocument();
  });

  it('Leave tab shows balances and requests to the manager of a direct report', async () => {
    await renderAs('manager', 'leave');
    const balances = await screen.findByRole('region', { name: 'Balances' });
    expect(await within(balances).findByText('Casual Leave')).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Leave requests of Jordan Lee' });
    expect(await within(table).findByText('Pending')).toBeInTheDocument();
    expect(within(table).getByText('2 days')).toBeInTheDocument();
  });

  it('Job tab: the manager sees the schedule read-only', async () => {
    await renderAs('manager', 'job');
    expect(await screen.findByText(/^Now: /)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Loading schedule history')).not.toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Assign schedule' })).not.toBeInTheDocument();
  });

  it('Job tab: an admin assigns a schedule from a date', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    await renderAs('admin', 'job');
    await user.click(await screen.findByRole('button', { name: 'Assign schedule' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Schedule' }));
    await user.click(await screen.findByRole('option', { name: /General/ }));
    const from = within(dialog).getByLabelText('Effective from');
    await user.clear(from);
    await user.type(from, '2027-01-04');
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    await waitFor(() => {
      expect(
        adapter.db
          .get('scheduleAssignments')
          .find((a) => a.employeeId === E.staff && a.effectiveFrom === '2027-01-04')?.schedule.id,
      ).toBe(FIXTURE_SCHEDULE_ID);
    });
    const history = await screen.findByRole('list', { name: 'Schedule history' });
    expect(await within(history).findByText('Upcoming')).toBeInTheDocument();
  });
});
