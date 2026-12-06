import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey } from '@hrms/domain';
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { EmployeesListPage } from './EmployeesListPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter;

beforeEach(async () => {
  adapter = await createTestMockAdapter();
});

afterEach(() => {
  adapter.dispose();
});

async function renderAs(persona: PersonaKey, search = '') {
  resetNavigation('/employees', search);
  await adapter.services.auth.loginAsPersona(persona);
  return renderWithServices(<EmployeesListPage />, {
    createServicesForMode: () => Promise.resolve(adapter.services),
  });
}

async function rowNames(): Promise<string[]> {
  const table = await screen.findByRole('table', { name: 'Employees' });
  await within(table).findAllByRole('link');
  return within(table)
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('EmployeesListPage', () => {
  it('Admin sees the whole organization and can add employees', async () => {
    await renderAs('admin');
    expect(await screen.findByRole('link', { name: /Add employee/ })).toBeInTheDocument();
    expect(await rowNames()).toEqual([
      'Taylor Brooks',
      'Riley Chen',
      'Casey Diaz',
      'Morgan Hale',
      'Jordan Lee',
      'Alex Morgan',
      'Sam Patel',
    ]);
  });

  it('applies the URL search to the service query', async () => {
    await renderAs('admin', 'q=riley');
    expect(await rowNames()).toEqual(['Riley Chen']);
  });

  it('Manager sees only the team, even with a hand-edited URL', async () => {
    await renderAs('manager');
    expect((await rowNames()).sort()).toEqual(
      ['Casey Diaz', 'Jordan Lee', 'Riley Chen', 'Taylor Brooks'].sort(),
    );
    expect(screen.queryByRole('link', { name: /Add employee/ })).not.toBeInTheDocument();
  });

  it('Manager filtering for another department gets an empty state', async () => {
    await renderAs('manager', 'departmentId=dep-fin');
    expect(await screen.findByText('No employees match these filters')).toBeInTheDocument();
    expect(screen.queryByText('Morgan Hale')).not.toBeInTheDocument();
  });
});
