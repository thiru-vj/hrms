import { createFixtureDataset, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { NotificationId, NotificationType, PersonaKey, UserId } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { notificationHref } from '../lib/notification-meta';
import { NotificationBell } from './NotificationBell';
import { NotificationsPage } from './NotificationsPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

const JORDAN = 'usr-jordan-lee' as UserId;
const SAM = 'usr-sam-patel' as UserId;

function note(
  id: string,
  recipientUserId: UserId,
  day: number,
  options: { read?: boolean; type?: NotificationType; title?: string } = {},
) {
  return {
    id: id as NotificationId,
    recipientUserId,
    type: options.type ?? ('LEAVE_APPROVED' as const),
    title: options.title ?? `Notification ${id}`,
    body: `Body of ${id}`,
    link: { entityType: 'LEAVE_REQUEST' as const, entityId: `lr-${id}` },
    readAt: options.read ? '2026-12-01T00:00:00.000Z' : null,
    createdAt: `2026-12-0${day}T10:00:00.000Z`,
  };
}

const NOTIFICATIONS = [
  note('j1', JORDAN, 1, { title: 'Leave approved' }),
  note('j2', JORDAN, 2, { read: true, title: 'Holiday announced', type: 'HOLIDAY_ANNOUNCED' }),
  note('j3', JORDAN, 3, { title: 'Leave rejected', type: 'LEAVE_REJECTED' }),
  note('s1', SAM, 4, { title: 'Jordan Lee requested leave', type: 'LEAVE_APPROVAL_REQUIRED' }),
];

let adapter: TestMockAdapter | undefined;

afterEach(() => {
  adapter?.dispose();
  adapter = undefined;
});

async function renderAs(persona: PersonaKey, ui: React.ReactElement, search = '') {
  resetNavigation('/notifications', search);
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset({ notifications: NOTIFICATIONS }),
  });
  await adapter.services.auth.loginAsPersona(persona);
  const services = adapter.services;
  return renderWithServices(ui, { createServicesForMode: () => Promise.resolve(services) });
}

describe('NotificationsPage', () => {
  it('shows only the signed-in user’s notifications, newest first (Staff)', async () => {
    await renderAs('staff', <NotificationsPage />);
    const list = await screen.findByRole('list', { name: 'Notifications' });
    const titles = within(list)
      .getAllByRole('listitem')
      .map((item) => item.querySelector('button')?.textContent ?? '');
    expect(titles).toHaveLength(3);
    expect(titles[0]).toContain('Leave rejected');
    expect(titles[2]).toContain('Leave approved');
    expect(screen.queryByText('Jordan Lee requested leave')).not.toBeInTheDocument();
    expect(await screen.findByText('You have 2 unread notifications.')).toBeInTheDocument();
  });

  it('scopes the list to the Manager', async () => {
    await renderAs('manager', <NotificationsPage />);
    expect(await screen.findByText('Jordan Lee requested leave')).toBeInTheDocument();
    expect(screen.queryByText('Leave rejected')).not.toBeInTheDocument();
  });

  it('shows the empty state for Admin, who has no notifications', async () => {
    await renderAs('admin', <NotificationsPage />);
    expect(
      await screen.findByRole('heading', { name: 'No notifications yet' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mark all as read/ })).toBeDisabled();
  });

  it('filters unread from the URL and marks one read', async () => {
    const user = userEvent.setup();
    await renderAs('staff', <NotificationsPage />, 'show=unread');
    const list = await screen.findByRole('list', { name: 'Notifications' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).queryByText('Holiday announced')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark "Leave rejected" as read' }));
    await waitFor(() => {
      expect(screen.getByText('You have 1 unread notification.')).toBeInTheDocument();
    });
    expect(adapter?.db.findById('notifications', 'j3')?.readAt).not.toBeNull();
  });

  it('opening a notification marks it read and navigates to its link', async () => {
    const user = userEvent.setup();
    await renderAs('staff', <NotificationsPage />);
    await user.click(await screen.findByRole('button', { name: /^Leave rejected/ }));
    expect(router.push).toHaveBeenCalledWith('/leave');
    await waitFor(() => {
      expect(adapter?.db.findById('notifications', 'j3')?.readAt).not.toBeNull();
    });
  });

  it('marks all as read', async () => {
    const user = userEvent.setup();
    await renderAs('staff', <NotificationsPage />);
    const button = await screen.findByRole('button', { name: /Mark all as read/ });
    await waitFor(() => {
      expect(button).toBeEnabled();
    });
    await user.click(button);
    expect(await screen.findByText('You have no unread notifications.')).toBeInTheDocument();
    expect(adapter?.db.get('notifications').filter((n) => n.readAt === null)).toEqual([
      expect.objectContaining({ id: 's1' }),
    ]);
  });
});

describe('NotificationBell', () => {
  it('shows the unread badge and a dropdown preview with working actions', async () => {
    const user = userEvent.setup();
    await renderAs('staff', <NotificationBell />);
    const bell = await screen.findByRole('button', { name: 'Notifications, 2 unread' });
    expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');

    await user.click(bell);
    const menu = await screen.findByRole('menu');
    expect(await within(menu).findByText('Leave rejected')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'View all notifications' })).toHaveAttribute(
      'href',
      '/notifications',
    );

    await user.click(within(menu).getByRole('menuitem', { name: /Mark all as read/ }));
    await waitFor(() => {
      expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    });
    expect(adapter?.db.findById('notifications', 'j1')?.readAt).not.toBeNull();
  });

  it('opening an item from the dropdown navigates (Manager → approvals)', async () => {
    const user = userEvent.setup();
    await renderAs('manager', <NotificationBell />);
    await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
    await user.click(await screen.findByRole('menuitem', { name: /Jordan Lee requested leave/ }));
    expect(router.push).toHaveBeenCalledWith('/approvals');
  });
});

describe('notificationHref', () => {
  it('maps links and types to pages', () => {
    expect(notificationHref({ type: 'SYSTEM', link: null })).toBeNull();
    expect(
      notificationHref({
        type: 'CORRECTION_SUBMITTED',
        link: { entityType: 'CORRECTION_REQUEST', entityId: 'cr-1' },
      }),
    ).toBe('/approvals');
    expect(
      notificationHref({
        type: 'CORRECTION_APPROVED',
        link: { entityType: 'CORRECTION_REQUEST', entityId: 'cr-1' },
      }),
    ).toBe('/attendance/corrections');
    expect(
      notificationHref({
        type: 'EMPLOYEE_ONBOARDED',
        link: { entityType: 'EMPLOYEE', entityId: 'emp-1' },
      }),
    ).toBe('/employees/emp-1');
    expect(
      notificationHref({
        type: 'PROFILE_UPDATED',
        link: { entityType: 'EMPLOYEE', entityId: 'emp-1' },
      }),
    ).toBe('/profile');
    expect(
      notificationHref({
        type: 'HOLIDAY_ANNOUNCED',
        link: { entityType: 'HOLIDAY', entityId: 'h' },
      }),
    ).toBe('/holidays');
  });
});
