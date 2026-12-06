import { createAttendanceFixture, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { navigationState, resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { AttendanceBoardPage } from './components/AttendanceBoardPage';
import { CorrectionsPage } from './components/CorrectionsPage';
import { MyAttendancePage } from './components/MyAttendancePage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  adapter = await createTestMockAdapter({ seed: () => createAttendanceFixture() });
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey, ui: ReactElement, pathname: string, search = '') {
  resetNavigation(pathname, search);
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(ui, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

describe('MyAttendancePage (B18)', () => {
  it('check-in then check-out updates the card, the calendar and the summary without a reload', async () => {
    const user = userEvent.setup();
    await renderAs('staff', <MyAttendancePage />, '/attendance');

    const checkIn = await screen.findByRole('button', { name: 'Check in' });
    expect(screen.getByText('Not checked in')).toBeInTheDocument();
    const calendar = await screen.findByRole('table', { name: 'Attendance for December 2026' });
    // Dec 1 absent, Dec 4 present.
    expect(
      within(calendar).getByRole('button', { name: /December 1, 2026: Absent/ }),
    ).toBeInTheDocument();
    expect(await screen.findByText('3 of 5 working days so far')).toBeInTheDocument();

    await user.click(checkIn);
    expect(await screen.findByRole('button', { name: 'Check out' })).toBeInTheDocument();
    expect(screen.getByText('Late by 30m')).toBeInTheDocument();
    expect(await screen.findByText('4 of 5 working days so far')).toBeInTheDocument();
    await waitFor(() => {
      expect(within(calendar).getByText(/December 7, 2026: Present \(late\)/)).toBeInTheDocument();
    });

    adapter.clock.set('2026-12-07T13:00:00.000Z'); // 18:30 local
    await user.click(screen.getByRole('button', { name: 'Check out' }));
    expect(await screen.findByText('You are done for today.')).toBeInTheDocument();
    expect(screen.getByTestId('worked')).toHaveTextContent('8h 30m');
  });

  it('shows the error state when the service fails', async () => {
    await adapter.services.auth.loginAsPersona('staff');
    adapter.services.attendance.today = () => Promise.reject(new Error('boom'));
    resetNavigation('/attendance');
    renderWithServices(<MyAttendancePage />, {
      createServicesForMode: () => Promise.resolve(adapter.services),
    });
    expect((await screen.findAllByRole('button', { name: /try again|retry/i })).length).toBe(1);
  });
});

describe('AttendanceBoardPage (B19)', () => {
  it('manager sees the team with status chips', async () => {
    const user = userEvent.setup();
    await renderAs('manager', <AttendanceBoardPage scope="team" />, '/attendance/team');
    const table = await screen.findByRole('table', { name: /Team attendance on 2026-12-07/ });
    expect(await within(table).findByText('Taylor Brooks')).toBeInTheDocument();
    expect(within(table).getByText('Jordan Lee')).toBeInTheDocument();
    expect(within(table).queryByText('Morgan Hale')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Late · 1' }));
    expect(navigationState.pathname).toBe('/attendance/team');
  });

  it('admin sees everyone on the organization board', async () => {
    await renderAs('admin', <AttendanceBoardPage scope="org" />, '/attendance/organization');
    const table = await screen.findByRole('table', { name: /Organization attendance/ });
    expect(await within(table).findByText('Morgan Hale')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All · 7' })).toBeInTheDocument();
  });

  it('admin filters the organization board by a department from the departments list', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <AttendanceBoardPage scope="org" />, '/attendance/organization');
    const table = await screen.findByRole('table', { name: /Organization attendance/ });
    expect(await within(table).findByText('Morgan Hale')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Department' }));
    // Every department is offered, including ones nobody on the board belongs to.
    expect(await screen.findByRole('option', { name: 'Human Resources' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Engineering' })).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'Finance' }));

    expect(router.replace).toHaveBeenLastCalledWith(
      expect.stringContaining('departmentId=dep-fin'),
      expect.anything(),
    );
  });

  it('filters by status from the URL', async () => {
    await renderAs(
      'manager',
      <AttendanceBoardPage scope="team" />,
      '/attendance/team',
      'status=LATE',
    );
    const table = await screen.findByRole('table', { name: /Team attendance/ });
    expect(await within(table).findByText('Taylor Brooks')).toBeInTheDocument();
    expect(within(table).queryByText('Jordan Lee')).not.toBeInTheDocument();
  });
});

describe('CorrectionsPage (B19)', () => {
  it('manager approves a team request from the review queue', async () => {
    const user = userEvent.setup();
    await renderAs('manager', <CorrectionsPage />, '/attendance/corrections', 'view=review');
    const table = await screen.findByRole('table', { name: 'Corrections to review' });
    expect(await within(table).findByText('Riley Chen')).toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: /Actions for Riley Chen/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(adapter.db.findById('attendance', 'att-riley-chen-2026-12-02')?.source).toBe(
        'CORRECTION',
      );
    });
    expect(await within(table).findByText('Approved')).toBeInTheDocument();
  });

  it('staff only sees their own requests (no review tab)', async () => {
    await renderAs('staff', <CorrectionsPage />, '/attendance/corrections', 'view=review');
    expect(
      await screen.findByRole('table', { name: 'My correction requests' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'To review' })).not.toBeInTheDocument();
    expect(await screen.findByText('You have not requested any corrections')).toBeInTheDocument();
  });
});
