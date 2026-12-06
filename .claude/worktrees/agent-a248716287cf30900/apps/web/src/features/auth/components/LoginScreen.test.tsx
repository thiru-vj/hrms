import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { DataMode } from '@hrms/app-core';
import { AppError } from '@hrms/data-access';
import type { HrmsServices } from '@hrms/data-access';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { SessionProbe, renderWithServices } from '@/test/services-harness';
import { LoginScreen } from './LoginScreen';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let demo: TestMockAdapter;

beforeEach(async () => {
  resetNavigation('/login');
  demo = await createTestMockAdapter();
});

afterEach(() => {
  demo.dispose();
});

/** Demo builds the test adapter; live fails like the real composition root (Stage A). */
const createServicesForMode = (mode: DataMode): Promise<HrmsServices> =>
  mode === 'demo'
    ? Promise.resolve(demo.services)
    : Promise.reject(
        new AppError('server', 'LIVE_NOT_CONFIGURED', 'Live backend not configured yet.'),
      );

function renderLogin(modes: readonly DataMode[] = ['demo']) {
  return renderWithServices(
    <>
      <LoginScreen modes={modes} />
      <SessionProbe />
    </>,
    { createServicesForMode, availableModes: modes },
  );
}

describe('LoginScreen: demo', () => {
  it('lists the three personas with role and what to try', async () => {
    renderLogin();
    const list = await screen.findByRole('list', { name: 'Demo personas' });
    const cards = within(list).getAllByRole('button');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'Sign in as Alex Morgan (Admin)',
      'Sign in as Sam Patel (Manager)',
      'Sign in as Jordan Lee (Staff)',
    ]);
    expect(within(list).getAllByText('What you can try')).toHaveLength(3);
    expect(screen.getByText(/Demo data stays in your browser/)).toBeInTheDocument();
    // A single enabled mode: no selector.
    expect(screen.queryByRole('radiogroup', { name: 'Data mode' })).not.toBeInTheDocument();
  });

  it('a persona card signs in and redirects to the dashboard', async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(await screen.findByRole('button', { name: 'Sign in as Jordan Lee (Staff)' }));

    await waitFor(() => {
      expect(screen.getByTestId('session')).toHaveTextContent('demo:authenticated:staff');
    });
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('honours a same-origin ?next= and ignores an external one', async () => {
    const user = userEvent.setup();
    resetNavigation('/login', 'next=%2Fleave%3Ftab%3Dmine');
    const { unmount } = renderLogin();
    await user.click(await screen.findByRole('button', { name: 'Sign in as Sam Patel (Manager)' }));
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/leave?tab=mine');
    });
    unmount();

    resetNavigation('/login', 'next=https%3A%2F%2Fevil.example');
    await demo.services.auth.logout();
    renderLogin();
    await user.click(await screen.findByRole('button', { name: 'Sign in as Sam Patel (Manager)' }));
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('redirects straight away when a session already exists', async () => {
    await demo.services.auth.loginAsPersona('admin');
    renderLogin();
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/dashboard');
    });
    expect(screen.queryByRole('list', { name: 'Demo personas' })).not.toBeInTheDocument();
  });
});

describe('LoginScreen: live', () => {
  it('shows only the enabled modes and the not-configured state, never a crash', async () => {
    const user = userEvent.setup();
    renderLogin(['demo', 'live']);

    const selector = await screen.findByRole('radiogroup', { name: 'Data mode' });
    expect(
      within(selector)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['Demo', 'Live']);
    await user.click(within(selector).getByRole('radio', { name: 'Live' }));

    expect(
      await screen.findByText('Live backend not configured yet — try Demo mode'),
    ).toBeInTheDocument();
    expect(within(selector).getByRole('radio', { name: 'Live' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByTestId('session')).toHaveTextContent('live:anonymous:none');
  });

  it('validates the live form, then reports the missing backend on submit', async () => {
    const user = userEvent.setup();
    renderLogin(['demo', 'live']);
    await user.click(await screen.findByRole('radio', { name: 'Live' }));
    const form = await screen.findByRole('form', { name: 'Live sign-in' });

    await user.click(within(form).getByRole('button', { name: 'Sign in' }));
    expect(await within(form).findAllByText('This field is required.')).not.toHaveLength(0);

    await user.type(within(form).getByLabelText('Workspace'), 'Not A Slug!');
    await user.type(within(form).getByLabelText('Email'), 'not-an-email');
    await user.click(within(form).getByRole('button', { name: 'Sign in' }));
    expect(
      await within(form).findByText('Use lowercase letters, digits and dashes.'),
    ).toBeInTheDocument();

    await user.clear(within(form).getByLabelText('Workspace'));
    await user.type(within(form).getByLabelText('Workspace'), 'lumen-works');
    await user.clear(within(form).getByLabelText('Email'));
    await user.type(within(form).getByLabelText('Email'), 'alex@lumen.example');
    await user.type(within(form).getByLabelText('Password'), 'anything');
    await user.click(within(form).getByRole('button', { name: 'Sign in' }));

    const alert = await within(form).findByRole('alert');
    expect(alert).toHaveTextContent('Could not sign in');
    expect(alert).toHaveTextContent('Live backend not configured yet.');
  });

  it('"Try demo mode" switches back to the persona cards', async () => {
    const user = userEvent.setup();
    renderLogin(['demo', 'live']);
    await user.click(await screen.findByRole('radio', { name: 'Live' }));
    await user.click(await screen.findByRole('button', { name: 'Try demo mode' }));
    expect(await screen.findByRole('list', { name: 'Demo personas' })).toBeInTheDocument();
    expect(screen.getByTestId('session')).toHaveTextContent('demo:anonymous:none');
  });
});
