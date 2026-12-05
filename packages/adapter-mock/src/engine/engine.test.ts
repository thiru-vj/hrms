import { AppError, isAppError, paginate } from '@hrms/data-access';
import { DomainError } from '@hrms/domain';
import { describe, expect, it } from 'vitest';
import { FIXTURE_IDS, createTestMockAdapter } from '../testing';
import { diffChanges, maskSensitive } from './audit';
import { toMockAppError } from './errors';
import { parseDemoFault } from './faults';
import { cursorPaginate, eq, listItems, matchesSearch } from './query';

const { employees: E } = FIXTURE_IDS;

function caught(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('guards', () => {
  it('requireActor → unauthenticated when signed out', async () => {
    const { ctx } = await createTestMockAdapter();
    expect(caught(() => ctx.requireActor())).toMatchObject({
      kind: 'unauthenticated',
      code: 'UNAUTHENTICATED',
    });
  });

  it('requirePermission → forbidden', async () => {
    const { ctx, services } = await createTestMockAdapter();
    await services.auth.loginAsPersona('staff');
    expect(caught(() => ctx.requirePermission('audit:read'))).toMatchObject({
      kind: 'forbidden',
      code: 'FORBIDDEN',
    });
    expect(ctx.requirePermission('leave:apply').user.id).toBe('usr-jordan-lee');
  });

  it('requireVisible → not_found (never forbidden) outside the scope', async () => {
    const { ctx, services } = await createTestMockAdapter();
    const perms = { teamPerm: 'employee:read:team', anyPerm: 'employee:read:any' } as const;

    await services.auth.loginAsPersona('manager');
    expect(() => ctx.requireVisible(E.staff, perms)).not.toThrow(); // direct report
    expect(() => ctx.requireVisible(E.manager, perms)).not.toThrow(); // self
    expect(caught(() => ctx.requireVisible(E.morganHale, perms))).toMatchObject({
      kind: 'not_found',
      code: 'NOT_FOUND',
    });

    await services.auth.loginAsPersona('staff');
    expect(caught(() => ctx.requireVisible(E.rileyChen, perms))).toMatchObject({
      kind: 'not_found',
    });

    await services.auth.loginAsPersona('admin');
    expect(() => ctx.requireVisible(E.morganHale, perms)).not.toThrow();
  });

  it('scopeFor picks the widest scope', async () => {
    const { ctx, services } = await createTestMockAdapter();
    const perms = {
      self: 'leave:read:self',
      team: 'leave:read:team',
      any: 'leave:read:any',
    } as const;
    await services.auth.loginAsPersona('staff');
    expect(ctx.scopeFor(perms).scope).toBe('self');
    expect(
      caught(() => ctx.scopeFor({ team: 'leave:read:team', self: 'audit:read' })),
    ).toMatchObject({
      kind: 'forbidden',
    });
    await services.auth.loginAsPersona('manager');
    expect(ctx.scopeFor(perms).scope).toBe('team');
    expect([...ctx.teamMemberIds()].sort()).toEqual(
      [E.caseyDiaz, E.staff, E.rileyChen, E.taylorBrooks].sort(),
    );
    await services.auth.loginAsPersona('admin');
    expect(ctx.scopeFor(perms).scope).toBe('org');
  });
});

describe('errors', () => {
  it('maps DomainError to AppError with the code kind and field', () => {
    const error = toMockAppError(
      new DomainError('LEAVE_OVERLAP', 'Overlaps', { field: 'startDate' }),
      'corr-1',
    );
    expect(error).toMatchObject({
      kind: 'conflict',
      code: 'LEAVE_OVERLAP',
      correlationId: 'corr-1',
      fieldErrors: [{ field: 'startDate', code: 'LEAVE_OVERLAP', message: 'Overlaps' }],
    });
    expect(toMockAppError(new DomainError('NOT_AN_APPROVER', 'no')).kind).toBe('forbidden');
    expect(toMockAppError(new TypeError('x is undefined'))).toMatchObject({
      kind: 'server',
      code: 'UNKNOWN_ERROR',
    });
    const original = new AppError('not_found', 'NOT_FOUND');
    expect(toMockAppError(original)).toBe(original);
  });
});

describe('faults', () => {
  it('parses ?demoFault=', () => {
    expect(parseDemoFault('network')).toBe('network');
    expect(parseDemoFault(' SLOW ')).toBe('slow');
    expect(parseDemoFault('nope')).toBeNull();
    expect(parseDemoFault(null)).toBeNull();
  });
});

describe('query helpers', () => {
  interface Item {
    id: string;
    name: string;
    dept: string | null;
  }
  const items: Item[] = [
    { id: '1', name: 'José Álvarez', dept: 'eng' },
    { id: '2', name: 'Ana Lee', dept: 'hr' },
    { id: '3', name: 'Bo Lee', dept: 'eng' },
    { id: '4', name: 'Cy', dept: null },
  ];
  const accessors = { name: (i: Item) => i.name, dept: (i: Item) => i.dept };

  it('search is case- and accent-insensitive; blank matches all', () => {
    expect(matchesSearch('jose', ['José Álvarez'])).toBe(true);
    expect(matchesSearch('  ', ['x'])).toBe(true);
    expect(matchesSearch('zz', ['x', null])).toBe(false);
  });

  it('search + filters + sort + page match data-access paginate semantics', () => {
    const page = listItems(
      items,
      { size: 1, page: 1, sort: [{ field: 'name', direction: 'desc' }] },
      {
        search: { q: 'lee', fields: (i) => [i.name] },
        filters: [eq((i) => i.dept, undefined)],
        accessors,
      },
    );
    const reference = paginate(
      items.filter((i) => i.name.includes('Lee')),
      { size: 1, page: 1, sort: [{ field: 'name', direction: 'desc' }] },
      { accessors },
    );
    expect(page).toEqual(reference);
    expect(page.items.map((i) => i.id)).toEqual(['2']);
    expect(listItems(items, {}, { filters: [eq((i) => i.dept, 'eng')] }).page.totalElements).toBe(
      2,
    );
    expect(
      listItems(
        items,
        {},
        { accessors, defaultSort: [{ field: 'dept', direction: 'asc' }] },
      ).items.map((i) => i.id),
    ).toEqual(['1', '3', '2', '4']);
  });

  it('cursor pagination walks the list', () => {
    const first = cursorPaginate(items, { limit: 3 });
    expect(first.items.map((i) => i.id)).toEqual(['1', '2', '3']);
    const second = cursorPaginate(items, { limit: 3, cursor: first.nextCursor });
    expect(second).toEqual({ items: [items[3]], nextCursor: null });
    expect(cursorPaginate(items, { cursor: 'garbage!' }).items).toHaveLength(4);
  });
});

describe('audit, notify and ids', () => {
  it('masks sensitive keys and diffs top-level fields', () => {
    expect(maskSensitive({ password: 'x', nested: { apiToken: 'y', ok: 1 } })).toEqual({
      password: '***',
      nested: { apiToken: '***', ok: 1 },
    });
    expect(diffChanges({ a: 1, b: 2, version: 1 }, { a: 1, b: 3, c: null, version: 2 })).toEqual([
      { field: 'b', before: 2, after: 3 },
    ]);
  });

  it('records audit entries for the actor on the WEB channel', async () => {
    const { ctx, services } = await createTestMockAdapter();
    await services.auth.loginAsPersona('admin');
    const log = ctx.audit({
      action: 'EMPLOYEE_UPDATED',
      entityType: 'EMPLOYEE',
      entityId: E.staff,
      before: { phone: null, password: 'old' },
      after: { phone: '1', password: 'new' },
    });
    expect(log).toMatchObject({
      actor: { userId: 'usr-alex-morgan', employeeId: E.admin, name: 'Alex Morgan' },
      actorType: 'USER',
      channel: 'WEB',
      changes: [
        { field: 'phone', before: null, after: '1' },
        { field: 'password', before: '***', after: '***' },
      ],
    });
    expect(log.correlationId).toMatch(/^demo-/);
    expect(ctx.db.findById('auditLogs', log.id)).toEqual(log);
  });

  it('notifies each recipient once and issues increasing ids', async () => {
    const { ctx } = await createTestMockAdapter();
    const rows = ctx.notify(['usr-sam-patel' as never, 'usr-sam-patel' as never, null], {
      type: 'LEAVE_SUBMITTED',
      title: 'New leave request',
      body: 'Jordan Lee applied for leave.',
      link: { entityType: 'LEAVE_REQUEST', entityId: 'lr-1' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ recipientUserId: 'usr-sam-patel', readAt: null });
    expect(ctx.ids.next('lr')).toBe('lr-m00001');
    expect(ctx.ids.next('lr')).toBe('lr-m00002');
    expect(ctx.ids.nextSequence('employeeCode')).toBe(8);
    expect(isAppError(caught(() => ctx.db.getById('leaveRequests', 'x')))).toBe(true);
  });
});
