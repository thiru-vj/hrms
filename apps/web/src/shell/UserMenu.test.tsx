import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { DataMode } from '@hrms/app-core';
import { AppError } from '@hrms/data-access';
import type { HrmsServices } from '@hrms/data-access';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as EnvModule from '@/config/env';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { SessionProbe, renderWithServices } from '@/test/services-harness';
import { AppShell } from './AppShell';
import { AuthGuard } from './AuthGuard';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

// This deployment offers both modes (the default env enables demo only).
vi.mock('@/config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof EnvModule>();
  return { ...actual, env: { ...actual.env, dataModes: ['demo', 'live'] } };
});

let adapter: TestMockAdapter;

beforeEach(async () => {
  resetNavigation('/dashboard');
  adapter = await createTestMockAdapter();
});

afterEach(() => {
  adapter.dispose();
});

const createServicesForMode = (mode: DataMode): Promise<HrmsServices> =>
  mode === 'demo'
    ? Promise.resolve(adapter.services)
    : Promise.reject(new AppError('server', 'LIVE_NOT_CONFIGURED'));

async function renderSignedIn() {
  await adapter.services.auth.loginAsPersona('admin');
  const harness = renderWithServices(
    <>
      <SessionProbe />
      <AuthGuard>
        <AppShell>
          <h1>Page content</h1>
        </AppShell>
      </AuthGuard>
    </>,
    { createServicesForMode, availableModes: ['demo', 'live'] },
  );
  await screen.findByText('Page content');
  return harness;
}

async function openMenuItem(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Account menu for Alex Morgan' }));
  await user.click(await screen.findByRole('menuitem', { name }));
  return user;
}

describe('UserMenu', () => {
  it('shows the session user with role and email', async () => {
    const user = userEvent.setup();
    await renderSignedIn();
    await user.click(screen.getByRole('button', { name: 'Account menu for Alex Morgan' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('Alex Morgan')).toBeInTheDocument();
    expect(within(menu).getByText('Admin')).toBeInTheDocument();
    expect(within(menu).getByText('alex.morgan@lumenworks.demo')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Reset demo data' })).toBeInTheDocument();
  });

  it('Switch mode asks first, then signs out, clears the cache and goes to the login page', async () => {
    const { queryClient } = await renderSignedIn();
    queryClient.setQueryData(['demo', 'employees', 'list', {}], ['cached']);

    const user = await openMenuItem('Switch mode');
    const dialog = await screen.findByRole('alertdialog', { name: 'Switch to Live mode?' });
    expect(screen.getByTestId('session')).toHaveTextContent('demo:authenticated:admin');

    await user.click(within(dialog).getByRole('button', { name: 'Sign out and switch' }));

    await waitFor(() => {
      expect(screen.getByTestId('session')).toHaveTextContent('live:anonymous:none');
    });
    expect(await adapter.services.auth.getSession()).toBeNull();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    await waitFor(() => {
      expect(router.replace).toHaveBeenLastCalledWith('/login');
    });
    // An intentional sign-out does not carry `?next=`.
    expect(router.replace).not.toHaveBeenCalledWith(expect.stringContaining('next='));
  });

  it('Cancel keeps the session', async () => {
    await renderSignedIn();
    const user = await openMenuItem('Switch mode');
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.getByTestId('session')).toHaveTextContent('demo:authenticated:admin');
  });

  it('Log out ends the session and returns to the login page', async () => {
    await renderSignedIn();
    await openMenuItem('Log out');
    await waitFor(() => {
      expect(screen.getByTestId('session')).toHaveTextContent('demo:anonymous:none');
    });
    await waitFor(() => {
      expect(router.replace).toHaveBeenLastCalledWith('/login');
    });
  });

  it('Reset demo data asks first and keeps the user signed in', async () => {
    await renderSignedIn();
    const spy = vi.spyOn(adapter.services.system, 'resetDemoData');
    const user = await openMenuItem('Reset demo data');
    const dialog = await screen.findByRole('alertdialog', { name: 'Reset demo data?' });
    await user.click(within(dialog).getByRole('button', { name: 'Reset data' }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledOnce();
    });
    expect(screen.getByTestId('session')).toHaveTextContent('demo:authenticated:admin');
  });
});
