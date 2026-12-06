import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { AppShell } from './AppShell';
import { AuthGuard } from './AuthGuard';
import { navigation } from './navigation';
import { PermissionGuard } from './PermissionGuard';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  resetNavigation('/dashboard');
  adapter = await createTestMockAdapter();
});

afterEach(() => {
  adapter.dispose();
});

/** The workspace layout (`app/(workspace)/layout.tsx`) around a page. */
async function renderWorkspace(persona: PersonaKey | null, pathname = '/dashboard') {
  resetNavigation(pathname);
  if (persona) await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(
    <AuthGuard>
      <AppShell>
        <PermissionGuard>
          <h1>Page content</h1>
        </PermissionGuard>
      </AppShell>
    </AuthGuard>,
    { createServicesForMode: () => Promise.resolve(adapter.services) },
  );
}

async function navLabels(): Promise<string[]> {
  const nav = await screen.findByRole('navigation', { name: 'Main' });
  return within(nav)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('AuthGuard', () => {
  it('sends anonymous users to /login with the current path as ?next=', async () => {
    await renderWorkspace(null, '/audit-logs');
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith('/login?next=%2Faudit-logs');
    });
    // The skeleton stays until the navigation happens; the page never renders.
    expect(screen.getByRole('status', { name: 'Restoring your session' })).toBeInTheDocument();
    expect(screen.queryByText('Page content')).not.toBeInTheDocument();
  });

  it('restores an existing session (a reload) and renders the page', async () => {
    await renderWorkspace('manager');
    expect(await screen.findByText('Page content')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('Sidebar per persona', () => {
  it('Admin sees every item', async () => {
    await renderWorkspace('admin');
    expect(await navLabels()).toEqual(navigation.map((item) => item.label));
  });

  it('Manager sees team items but no admin ones', async () => {
    await renderWorkspace('manager');
    const labels = await navLabels();
    expect(labels).toEqual(
      expect.arrayContaining(['Employees', 'Team attendance', 'Approvals', 'Reports']),
    );
    for (const hidden of ['Audit logs', 'Organization attendance', 'Company', 'Leave types']) {
      expect(labels).not.toContain(hidden);
    }
  });

  it('Staff sees only self-service items (no Employees, no Audit logs)', async () => {
    await renderWorkspace('staff');
    const labels = await navLabels();
    expect(labels).toEqual(expect.arrayContaining(['Dashboard', 'My attendance', 'My leave']));
    for (const hidden of ['Employees', 'Audit logs', 'Approvals', 'Team attendance', 'Reports']) {
      expect(labels).not.toContain(hidden);
    }
  });

  it('gives each persona a different sidebar', async () => {
    const sidebars: string[] = [];
    for (const persona of ['admin', 'manager', 'staff'] as const) {
      const { unmount } = await renderWorkspace(persona);
      sidebars.push((await navLabels()).join('|'));
      unmount();
    }
    expect(new Set(sidebars).size).toBe(3);
  });
});

describe('PermissionGuard', () => {
  it('shows the 403 screen to Staff on an admin route', async () => {
    await renderWorkspace('staff', '/audit-logs');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.queryByText('Page content')).not.toBeInTheDocument();
  });

  it('lets Admin open the same route', async () => {
    await renderWorkspace('admin', '/audit-logs');
    expect(await screen.findByText('Page content')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Access denied' })).not.toBeInTheDocument();
  });

  it('applies to sub-pages that are not in the sidebar', async () => {
    await renderWorkspace('manager', '/employees/new');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });
});
