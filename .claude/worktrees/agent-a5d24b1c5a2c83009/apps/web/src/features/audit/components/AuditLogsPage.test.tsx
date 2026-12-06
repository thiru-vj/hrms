import { createFixtureDataset, createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import type { AuditLog, AuditLogId, PersonaKey, UserId } from '@hrms/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetNavigation, router } from '@/test/next-navigation-mock';
import { renderWithServices } from '@/test/services-harness';
import { PermissionGuard } from '@/shell/PermissionGuard';
import { AuditLogsPage } from './AuditLogsPage';

vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));

const SAM = { userId: 'usr-sam-patel' as UserId, employeeId: null, name: 'Sam Patel' };

function log(id: string, occurredAt: string, patch: Partial<AuditLog> = {}): AuditLog {
  return {
    id: id as AuditLogId,
    occurredAt,
    actor: SAM,
    actorType: 'USER',
    channel: 'WEB',
    clientId: 'web',
    action: 'EMPLOYEE_UPDATED',
    entityType: 'EMPLOYEE',
    entityId: 'emp-jordan-lee',
    entityLabel: 'EMP-0003 · Jordan Lee',
    changes: [
      { field: 'phone', before: '+91 1', after: '+91 2' },
      { field: 'nickname', before: null, after: 'JL' },
    ],
    override: false,
    correlationId: `corr-${id}`,
    ipAddress: '10.0.0.1',
    userAgent: null,
    ...patch,
  };
}

const LOGS: AuditLog[] = [
  log('aud-1', '2026-12-01T05:00:00.000Z'),
  log('aud-2', '2026-12-03T05:00:00.000Z', {
    action: 'HOLIDAY_CREATED',
    entityType: 'HOLIDAY',
    entityId: 'hol-1',
    entityLabel: 'Founders Day',
    changes: [{ field: 'name', before: null, after: 'Founders Day' }],
  }),
];

let adapter: TestMockAdapter | undefined;

afterEach(() => {
  adapter?.dispose();
  adapter = undefined;
});

async function renderAs(persona: PersonaKey, ui: React.ReactElement, search = '') {
  resetNavigation('/audit-logs', search);
  adapter = await createTestMockAdapter({ seed: () => createFixtureDataset({ auditLogs: LOGS }) });
  await adapter.services.auth.loginAsPersona(persona);
  const services = adapter.services;
  return renderWithServices(ui, { createServicesForMode: () => Promise.resolve(services) });
}

async function rows(): Promise<HTMLElement[]> {
  const table = await screen.findByRole('table', { name: 'Audit log entries' });
  return within(table).getAllByRole('row').slice(1);
}

describe('AuditLogsPage', () => {
  it.each(['staff', 'manager'] as const)('is a 403 for %s (route guard)', async (persona) => {
    await renderAs(
      persona,
      <PermissionGuard>
        <AuditLogsPage />
      </PermissionGuard>,
    );
    expect(await screen.findByText('403')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Audit logs' })).not.toBeInTheDocument();
  });

  it('shows the forbidden error if rendered without the guard (the mock enforces it too)', async () => {
    await renderAs('staff', <AuditLogsPage />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('lists entries newest first with resolved actor names for Admin', async () => {
    await renderAs('admin', <AuditLogsPage />);
    const list = await rows();
    // LOGIN (just now), then the seeded entries.
    expect(list).toHaveLength(3);
    expect(list[0]).toHaveTextContent('Login');
    expect(list[0]).toHaveTextContent('Alex Morgan');
    expect(list[1]).toHaveTextContent('Holiday created');
    expect(list[1]).toHaveTextContent('Founders Day');
    expect(list[2]).toHaveTextContent('Employee updated');
    expect(list[2]).toHaveTextContent('Sam Patel');
    expect(list[2]).toHaveTextContent('2 fields');
  });

  it('applies the filters from the URL', async () => {
    await renderAs('admin', <AuditLogsPage />, 'entityType=HOLIDAY');
    await waitFor(async () => {
      expect(await rows()).toHaveLength(1);
    });
    expect((await rows())[0]).toHaveTextContent('Founders Day');
    expect(screen.getByRole('button', { name: /Clear filters \(1\)/ })).toBeInTheDocument();
  });

  it('filters by actor and date range from the URL', async () => {
    await renderAs(
      'admin',
      <AuditLogsPage />,
      'actorId=usr-sam-patel&from=2026-12-01&to=2026-12-02',
    );
    await waitFor(async () => {
      expect(await rows()).toHaveLength(1);
    });
    expect((await rows())[0]).toHaveTextContent('Employee updated');
  });

  it('shows the empty state when nothing matches', async () => {
    await renderAs('admin', <AuditLogsPage />, 'entityId=nope');
    expect(
      await screen.findByRole('heading', { name: 'No entries match these filters' }),
    ).toBeInTheDocument();
  });

  it('writes a filter change to the URL', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <AuditLogsPage />);
    await rows();
    await user.type(screen.getByRole('searchbox', { name: 'Record ID' }), 'hol-1{Enter}');
    expect(router.replace).toHaveBeenCalledWith('/audit-logs?entityId=hol-1', { scroll: false });
  });

  it('opens the detail sheet with the diff and can jump to the record history', async () => {
    const user = userEvent.setup();
    await renderAs('admin', <AuditLogsPage />);
    const list = await rows();
    await user.click(within(list[2]!).getByRole('button', { name: /View details/ }));

    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Employee updated' })).toBeInTheDocument();
    expect(within(sheet).getByText('Sam Patel')).toBeInTheDocument();
    expect(within(sheet).getByText('corr-aud-1')).toBeInTheDocument();
    const diff = within(sheet).getByRole('group', { name: /Changes to EMP-0003/ });
    expect(within(diff).getByText('"+91 2"').closest('[data-status]')).toHaveAttribute(
      'data-status',
      'changed',
    );
    expect(
      within(diff).getByText('"JL"', { exact: false }).closest('[data-status]'),
    ).toHaveAttribute('data-status', 'added');

    await user.click(within(sheet).getByRole('button', { name: /Show history/ }));
    expect(router.replace).toHaveBeenCalledWith(
      '/audit-logs?entityType=EMPLOYEE&entityId=emp-jordan-lee',
      { scroll: false },
    );
  });
});
