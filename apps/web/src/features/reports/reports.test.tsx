import { createReportsFixture, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { PersonaKey, ReportType } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { PermissionGuard } from '@/shell/PermissionGuard';
import { ReportPage } from './components/ReportPage';
import { ReportsCatalogPage } from './components/ReportsCatalogPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

let adapter: TestMockAdapter | undefined;
const createObjectURL = vi.fn((_blob: Blob) => 'blob:report');
const revokeObjectURL = vi.fn((_url: string) => undefined);

beforeEach(() => {
  // jsdom has no object URLs.
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
});

afterEach(() => {
  adapter?.dispose();
  adapter = undefined;
  vi.restoreAllMocks();
});

async function renderAs(persona: PersonaKey, ui: ReactElement, path: string, search = '') {
  resetNavigation(path, search);
  adapter = await createTestMockAdapter({
    seed: () => createReportsFixture(),
    slowFaultMs: 200,
  });
  await adapter.services.auth.loginAsPersona(persona);
  const services = adapter.services;
  return renderWithServices(ui, { createServicesForMode: () => Promise.resolve(services) });
}

function renderReport(persona: PersonaKey, type: ReportType, search = '') {
  return renderAs(
    persona,
    <PermissionGuard>
      <ReportPage type={type} />
    </PermissionGuard>,
    `/reports/${type}`,
    search,
  );
}

async function bodyRows(name: string): Promise<HTMLElement[]> {
  const table = await screen.findByRole('table', { name });
  return within(table).getAllByRole('row').slice(1);
}

describe('ReportsCatalogPage', () => {
  it('lists the team reports for a manager (no organization-only report)', async () => {
    await renderAs('manager', <ReportsCatalogPage />, '/reports');
    const list = await screen.findByRole('list', { name: 'Available reports' });
    const titles = within(list)
      .getAllByRole('heading')
      .map((h) => h.textContent);
    expect(titles).toEqual([
      'Employees',
      'Daily attendance',
      'Monthly attendance',
      'Leave utilization',
      'Availability',
    ]);
    expect(within(list).getByRole('link', { name: /Daily attendance/ })).toHaveAttribute(
      'href',
      '/reports/attendance',
    );
    expect(screen.getByText(/cover your direct reports/)).toBeInTheDocument();
  });

  it('lists every report for an admin', async () => {
    await renderAs('admin', <ReportsCatalogPage />, '/reports');
    const list = await screen.findByRole('list', { name: 'Available reports' });
    expect(within(list).getAllByRole('link')).toHaveLength(6);
  });

  it('is a 403 for staff (route guard)', async () => {
    await renderAs(
      'staff',
      <PermissionGuard>
        <ReportsCatalogPage />
      </PermissionGuard>,
      '/reports',
    );
    expect(await screen.findByText('403')).toBeInTheDocument();
  });
});

describe('ReportPage', () => {
  it('runs the report with the URL filters and shows the team rows and the summary chart', async () => {
    await renderReport('manager', 'attendance', 'from=2026-12-01&to=2026-12-04');
    expect(await screen.findByRole('heading', { name: 'Daily attendance' })).toBeInTheDocument();
    await waitFor(async () => {
      expect(await bodyRows('Daily attendance report')).toHaveLength(16);
    });
    const rows = await bodyRows('Daily attendance report');
    // Default order: newest date first, then name.
    expect(rows[0]).toHaveTextContent('Casey Diaz');
    expect(rows[0]).toHaveTextContent('On leave');
    expect(screen.queryByText('Morgan Hale')).not.toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Working days by status' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Across all 16 matching rows')).toBeInTheDocument();
    expect(screen.getByText('Absent: 9 days')).toBeInTheDocument();
  });

  it('applies a status filter from the URL to the table and the chart', async () => {
    await renderReport('manager', 'attendance', 'from=2026-12-01&to=2026-12-04&status=LATE');
    await waitFor(async () => {
      expect(await bodyRows('Daily attendance report')).toHaveLength(1);
    });
    expect((await bodyRows('Daily attendance report'))[0]).toHaveTextContent('Jordan Lee');
    expect(await screen.findByText('Across all 1 matching rows')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Clear filters \(3\)/ })).toBeInTheDocument();
  });

  it('writes a filter change to the URL', async () => {
    const user = userEvent.setup();
    await renderReport('admin', 'employees');
    await bodyRows('Employees report');
    await user.type(
      screen.getByRole('searchbox', { name: 'Search name, code or email' }),
      'riley{Enter}',
    );
    expect(router.replace).toHaveBeenCalledWith('/reports/employees?q=riley', { scroll: false });
  });

  it('exports the full filtered report as a CSV download and audits it', async () => {
    const user = userEvent.setup();
    const clicks: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push(this);
    });
    await renderReport('manager', 'attendance', 'from=2026-12-01&to=2026-12-04&size=10');
    await waitFor(async () => {
      expect(await bodyRows('Daily attendance report')).toHaveLength(10);
    });

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));

    await waitFor(() => {
      expect(clicks).toHaveLength(1);
    });
    expect(clicks[0]?.download).toBe('attendance_2026-12-01_2026-12-04.csv');
    expect(clicks[0]?.href).toBe('blob:report');
    const [blob] = createObjectURL.mock.calls[0] ?? [];
    if (!blob) throw new Error('no download');
    expect(blob.type).toBe('text/csv;charset=utf-8');
    // Every filtered row, not just the visible page of 10.
    const text = await blob.text();
    expect(text.trim().split('\r\n')).toHaveLength(1 + 16);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
    expect(adapter?.db.get('auditLogs').filter((a) => a.action === 'REPORT_EXPORTED')).toHaveLength(
      1,
    );
  });

  it('shows a pending state while the export is being prepared', async () => {
    const user = userEvent.setup();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await renderReport('admin', 'departments');
    await bodyRows('Departments report');
    // Every call now takes 200 ms (the demo "slow" fault).
    adapter?.setFault('slow');
    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    const pending = await screen.findByRole('button', { name: /Preparing CSV/ });
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute('aria-busy', 'true');
    expect(await screen.findByRole('button', { name: 'Export CSV' })).toBeEnabled();
  });

  it('the departments report is a 403 for a manager (route guard)', async () => {
    await renderReport('manager', 'departments');
    expect(await screen.findByText('403')).toBeInTheDocument();
  });
});
