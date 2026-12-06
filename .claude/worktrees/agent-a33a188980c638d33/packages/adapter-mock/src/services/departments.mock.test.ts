import { expectAppError } from '@hrms/data-access/testing';
import type { CreateDepartmentInput } from '@hrms/data-access';
import type { DepartmentId } from '@hrms/domain';
import { describe, expect, it } from 'vitest';
import { FIXTURE_IDS, createTestMockAdapter } from '../testing';

const { hr, engineering, finance } = FIXTURE_IDS.departments;
const { admin, manager, staff, morganHale } = FIXTURE_IDS.employees;

async function signedIn(persona: 'admin' | 'manager' | 'staff' = 'admin') {
  const adapter = await createTestMockAdapter();
  await adapter.services.auth.loginAsPersona(persona);
  return adapter;
}

const NEW_DEPT: CreateDepartmentInput = {
  code: 'ops',
  name: 'Operations',
  description: '  Keeps the lights on  ',
  parentId: null,
  headEmployeeId: null,
};

describe('departments.list / get / listAll', () => {
  it.each(['admin', 'manager', 'staff'] as const)('%s can read', async (persona) => {
    const { services } = await signedIn(persona);
    const page = await services.departments.list({});
    expect(page.items.map((d) => d.name)).toEqual(['Engineering', 'Finance', 'Human Resources']);
    expect(page.items.find((d) => d.id === engineering)?.memberCount).toBe(5);
    expect((await services.departments.get(hr)).head?.id).toBe(admin);
    expect(await services.departments.listAll()).toHaveLength(3);
  });

  it('searches, filters and sorts through the service', async () => {
    const { services } = await signedIn();
    expect((await services.departments.list({ q: 'fin' })).items.map((d) => d.code)).toEqual([
      'FIN',
    ]);
    const bySize = await services.departments.list({
      sort: [{ field: 'memberCount', direction: 'desc' }],
    });
    expect(bySize.items.map((d) => d.memberCount)).toEqual([5, 1, 1]);
    expect((await services.departments.list({ status: 'INACTIVE' })).items).toEqual([]);
  });

  it('requires a session and returns not_found for unknown ids', async () => {
    const { services } = await createTestMockAdapter();
    await expectAppError(services.departments.list({}), { kind: 'unauthenticated' });
    await services.auth.loginAsPersona('staff');
    await expectAppError(services.departments.get('dep-nope' as DepartmentId), {
      kind: 'not_found',
    });
  });

  it('derives memberCount from the employee table', async () => {
    const { services, db } = await signedIn();
    db.update('employees', morganHale, { employmentStatus: 'INACTIVE' });
    expect((await services.departments.get(finance)).memberCount).toBe(0);
  });
});

describe('departments writes (admin only)', () => {
  it.each(['manager', 'staff'] as const)('%s is forbidden', async (persona) => {
    const { services } = await signedIn(persona);
    await expectAppError(services.departments.create(NEW_DEPT), { kind: 'forbidden' });
    await expectAppError(services.departments.deactivate(finance, { version: 1 }), {
      kind: 'forbidden',
    });
    await expectAppError(
      services.departments.assignHead(hr, { headEmployeeId: staff, version: 1 }),
      {
        kind: 'forbidden',
      },
    );
    await expectAppError(services.departments.headCandidates({}), { kind: 'forbidden' });
  });

  it('creates with a normalized code, a parent and a head, and audits it', async () => {
    const { services, db } = await signedIn();
    const created = await services.departments.create({
      ...NEW_DEPT,
      parentId: engineering,
      headEmployeeId: manager,
    });
    expect(created).toMatchObject({
      code: 'OPS',
      description: 'Keeps the lights on',
      parent: { id: engineering, code: 'ENG' },
      head: { id: manager, fullName: 'Sam Patel' },
      memberCount: 0,
      status: 'ACTIVE',
      version: 1,
    });
    expect(db.get('auditLogs').at(-1)).toMatchObject({
      action: 'DEPARTMENT_CREATED',
      entityType: 'DEPARTMENT',
      entityId: created.id,
    });
    expect((await services.departments.list({ parentId: engineering })).items).toHaveLength(1);
  });

  it('rejects duplicate codes and inactive heads with field errors', async () => {
    const { services, db } = await signedIn();
    await expectAppError(services.departments.create({ ...NEW_DEPT, code: 'eng' }), {
      kind: 'validation',
      code: 'VALIDATION_ERROR',
    });
    db.update('employees', morganHale, { employmentStatus: 'INACTIVE' });
    const error = await services.departments
      .create({ ...NEW_DEPT, headEmployeeId: morganHale })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      kind: 'validation',
      code: 'EMPLOYEE_INACTIVE',
      fieldErrors: [expect.objectContaining({ field: 'headEmployeeId' })],
    });
  });

  it('rejects hierarchy cycles', async () => {
    const { services } = await signedIn();
    const child = await services.departments.create({ ...NEW_DEPT, parentId: engineering });
    const eng = await services.departments.get(engineering);
    const update = { ...eng, description: null, headEmployeeId: null, version: eng.version };
    const self = await services.departments
      .update(engineering, { ...update, parentId: engineering })
      .catch((e: unknown) => e);
    expect(self).toMatchObject({
      kind: 'validation',
      fieldErrors: [expect.objectContaining({ field: 'parentId' })],
    });
    await expectAppError(
      services.departments.update(engineering, { ...update, parentId: child.id }),
      {
        kind: 'validation',
      },
    );
  });

  it('cascades a rename to employees and child departments', async () => {
    const { services, db } = await signedIn();
    const child = await services.departments.create({ ...NEW_DEPT, parentId: engineering });
    const eng = await services.departments.get(engineering);
    await services.departments.update(engineering, {
      code: 'ENG',
      name: 'Product Engineering',
      description: null,
      parentId: null,
      headEmployeeId: eng.head?.id ?? null,
      version: eng.version,
    });
    expect(db.findById('employees', staff)?.department?.name).toBe('Product Engineering');
    expect((await services.departments.get(child.id)).parent?.name).toBe('Product Engineering');
  });

  it('refuses to deactivate with active members or sub-departments', async () => {
    const { services, db } = await signedIn();
    await expectAppError(services.departments.deactivate(engineering, { version: 1 }), {
      kind: 'conflict',
      code: 'DEPARTMENT_HAS_ACTIVE_MEMBERS',
    });
    const child = await services.departments.create({ ...NEW_DEPT, parentId: finance });
    db.update('employees', morganHale, { employmentStatus: 'INACTIVE' });
    const error = await services.departments
      .deactivate(finance, { version: 1 })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: 'DEPARTMENT_HAS_ACTIVE_MEMBERS',
      details: { activeMembers: 0, activeSubDepartments: 1 },
    });
    await services.departments.deactivate(child.id, { version: 1 });
    const done = await services.departments.deactivate(finance, { version: 1 });
    expect(done.status).toBe('INACTIVE');
    expect(db.get('auditLogs').at(-1)?.action).toBe('DEPARTMENT_DEACTIVATED');
    // A child cannot be activated under an inactive parent; the parent can.
    await expectAppError(services.departments.activate(child.id, { version: 2 }), {
      code: 'INVALID_STATE_TRANSITION',
    });
    expect((await services.departments.activate(finance, { version: 2 })).status).toBe('ACTIVE');
  });

  it('checks the version', async () => {
    const { services } = await signedIn();
    await expectAppError(
      services.departments.assignHead(hr, { headEmployeeId: staff, version: 7 }),
      {
        kind: 'conflict',
        code: 'VERSION_CONFLICT',
      },
    );
  });

  it('assigns a head, audits it and notifies the new head', async () => {
    const { services, db } = await signedIn();
    const updated = await services.departments.assignHead(finance, {
      headEmployeeId: morganHale,
      version: 1,
    });
    expect(updated.head?.id).toBe(morganHale);
    expect(db.get('auditLogs').at(-1)?.action).toBe('DEPARTMENT_HEAD_ASSIGNED');
    expect(db.get('notifications').at(-1)).toMatchObject({
      recipientUserId: 'usr-morgan-hale',
      link: { entityType: 'DEPARTMENT', entityId: finance },
    });
    const cleared = await services.departments.assignHead(finance, {
      headEmployeeId: null,
      version: updated.version,
    });
    expect(cleared.head).toBeNull();
  });
});

describe('departments.listMembers / headCandidates', () => {
  it('pages the members of a department for every persona', async () => {
    const { services } = await signedIn('staff');
    const page = await services.departments.listMembers(engineering, { size: 2 });
    expect(page.page.totalElements).toBe(5);
    expect(page.items.map((e) => e.fullName)).toEqual(['Casey Diaz', 'Jordan Lee']);
    const search = await services.departments.listMembers(engineering, { q: 'riley' });
    expect(search.items.map((e) => e.fullName)).toEqual(['Riley Chen']);
  });

  it('lists active head candidates matching the search', async () => {
    const { services, db } = await signedIn();
    db.update('employees', morganHale, { employmentStatus: 'INACTIVE' });
    const all = await services.departments.headCandidates();
    expect(all.map((e) => e.fullName)).not.toContain('Morgan Hale');
    expect(all).toHaveLength(6);
    expect(
      (await services.departments.headCandidates({ q: 'EMP-00002' })).map((e) => e.id),
    ).toEqual([manager]);
    expect(await services.departments.headCandidates({ limit: 2 })).toHaveLength(2);
  });
});
