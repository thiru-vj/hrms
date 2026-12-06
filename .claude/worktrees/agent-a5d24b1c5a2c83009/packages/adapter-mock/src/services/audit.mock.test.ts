import type { AuditLog, AuditLogId, EmployeeId, UserId } from '@hrms/domain';
import { afterEach, describe, expect, it } from 'vitest';
import { createFixtureDataset, createTestMockAdapter } from '../testing';
import type { TestMockAdapter } from '../testing';

const ALEX = { userId: 'usr-alex-morgan' as UserId, employeeId: null, name: 'Old Alex' };
const SAM = { userId: 'usr-sam-patel' as UserId, employeeId: null, name: 'Sam Patel' };

function log(id: string, occurredAt: string, patch: Partial<AuditLog> = {}): AuditLog {
  return {
    id: id as AuditLogId,
    occurredAt,
    actor: ALEX,
    actorType: 'USER',
    channel: 'WEB',
    clientId: 'web',
    action: 'EMPLOYEE_UPDATED',
    entityType: 'EMPLOYEE',
    entityId: 'emp-1',
    entityLabel: 'EMP-1 · One',
    changes: [{ field: 'phone', before: '1', after: '2' }],
    override: false,
    correlationId: `corr-${id}`,
    ipAddress: null,
    userAgent: null,
    ...patch,
  };
}

const SEEDED: AuditLog[] = [
  // 2026-11-30T20:00Z is 2026-12-01 01:30 in Asia/Kolkata (the org zone).
  log('aud-1', '2026-11-30T20:00:00.000Z'),
  log('aud-2', '2026-12-02T05:00:00.000Z', { actor: SAM, entityId: 'emp-2' }),
  log('aud-3', '2026-12-04T05:00:00.000Z', {
    entityType: 'HOLIDAY',
    entityId: 'hol-1',
    action: 'HOLIDAY_CREATED',
  }),
  log('aud-4', '2026-12-06T05:00:00.000Z', {
    actor: null,
    actorType: 'SYSTEM',
    channel: 'SYSTEM',
  }),
];

let adapter: TestMockAdapter;

async function setup(auditLogs: AuditLog[] = SEEDED): Promise<TestMockAdapter> {
  adapter = await createTestMockAdapter({ seed: () => createFixtureDataset({ auditLogs }) });
  return adapter;
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a rejection');
}

const ids = (items: readonly AuditLog[]) => items.map((a) => a.id);

afterEach(() => {
  adapter.dispose();
});

describe('audit (mock)', () => {
  it.each(['staff', 'manager'] as const)('denies %s (forbidden)', async (persona) => {
    const { services } = await setup();
    await services.auth.loginAsPersona(persona);
    for (const call of [
      services.audit.list({}),
      services.audit.get('aud-1' as AuditLogId),
      services.audit.listActors(),
    ]) {
      expect(await rejection(call)).toMatchObject({ kind: 'forbidden', code: 'FORBIDDEN' });
    }
  });

  it('lists newest first for Admin (after the LOGIN entry)', async () => {
    const { services } = await setup();
    await services.auth.loginAsPersona('admin');
    const page = await services.audit.list({});
    expect(page.items[0]).toMatchObject({ action: 'LOGIN', entityType: 'USER' });
    expect(ids(page.items.slice(1))).toEqual(['aud-4', 'aud-3', 'aud-2', 'aud-1']);
    expect(page.nextCursor).toBeNull();
  });

  it('filters by entity type, entity id, actor and action', async () => {
    const { services } = await setup();
    await services.auth.loginAsPersona('admin');
    expect(ids((await services.audit.list({ entityType: 'HOLIDAY' })).items)).toEqual(['aud-3']);
    expect(ids((await services.audit.list({ entityId: ' emp-2 ' })).items)).toEqual(['aud-2']);
    expect(ids((await services.audit.list({ actorId: SAM.userId })).items)).toEqual(['aud-2']);
    expect(
      ids(
        (await services.audit.list({ entityType: 'EMPLOYEE', action: 'EMPLOYEE_UPDATED' })).items,
      ),
    ).toEqual(['aud-4', 'aud-2', 'aud-1']);
  });

  it('filters by an inclusive date range in the organization zone', async () => {
    const { services } = await setup();
    await services.auth.loginAsPersona('admin');
    expect(
      ids((await services.audit.list({ from: '2026-12-01', to: '2026-12-01' })).items),
    ).toEqual(['aud-1']);
    expect(
      ids((await services.audit.list({ from: '2026-12-02', to: '2026-12-04' })).items),
    ).toEqual(['aud-3', 'aud-2']);
    expect(ids((await services.audit.list({ to: '2026-12-02' })).items)).toEqual([
      'aud-2',
      'aud-1',
    ]);
  });

  it('rejects an invalid or inverted date range', async () => {
    const { services } = await setup();
    await services.auth.loginAsPersona('admin');
    expect(await rejection(services.audit.list({ from: '12/01/2026' }))).toMatchObject({
      kind: 'validation',
      fieldErrors: [expect.objectContaining({ field: 'from' })],
    });
    expect(
      await rejection(services.audit.list({ from: '2026-12-05', to: '2026-12-01' })),
    ).toMatchObject({
      kind: 'validation',
      fieldErrors: [expect.objectContaining({ field: 'to' })],
    });
  });

  it('pages with a cursor', async () => {
    const { services } = await setup();
    await services.auth.loginAsPersona('admin');
    const first = await services.audit.list({ entityType: 'EMPLOYEE', limit: 2 });
    expect(ids(first.items)).toEqual(['aud-4', 'aud-2']);
    const second = await services.audit.list({
      entityType: 'EMPLOYEE',
      limit: 2,
      cursor: first.nextCursor,
    });
    expect(ids(second.items)).toEqual(['aud-1']);
    expect(second.nextCursor).toBeNull();
  });

  it('resolves actor names from the people data and lists distinct actors', async () => {
    const { services } = await setup([
      ...SEEDED,
      log('aud-5', '2026-12-06T06:00:00.000Z', {
        actor: { ...SAM, employeeId: 'emp-sam-patel' as EmployeeId, name: 'Stale' },
      }),
    ]);
    await services.auth.loginAsPersona('admin');
    const one = await services.audit.get('aud-1' as AuditLogId);
    expect(one.actor?.name).toBe('Alex Morgan');
    expect((await services.audit.get('aud-5' as AuditLogId)).actor?.name).toBe('Sam Patel');
    expect(await rejection(services.audit.get('aud-missing' as AuditLogId))).toMatchObject({
      kind: 'not_found',
    });
    const actors = await services.audit.listActors();
    expect(actors.map((a) => a.userId)).toEqual([ALEX.userId, SAM.userId]);
  });

  it('shows entries written by other mutations (system.resetDemoData, ctx.audit)', async () => {
    const { services, ctx } = await setup([]);
    await services.auth.loginAsPersona('admin');
    await services.system.resetDemoData();
    ctx.transaction(() =>
      ctx.audit({
        action: 'DEPARTMENT_UPDATED',
        entityType: 'DEPARTMENT',
        entityId: 'dep-hr',
        before: { name: 'HR', version: 1 },
        after: { name: 'People', version: 2 },
      }),
    );
    const page = await services.audit.list({});
    expect(page.items.map((a) => a.action)).toEqual(['DEPARTMENT_UPDATED', 'DEMO_DATA_RESET']);
    expect(page.items[0]).toMatchObject({
      channel: 'WEB',
      actor: { userId: ALEX.userId, name: 'Alex Morgan' },
      changes: [{ field: 'name', before: 'HR', after: 'People' }],
    });
  });
});
