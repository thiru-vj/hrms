import { expectAppError } from '@hrms/data-access/testing';
import type { DesignationId } from '@hrms/domain';
import { describe, expect, it } from 'vitest';
import { FIXTURE_IDS, createTestMockAdapter } from '../testing';

const ENGINEER = 'des-engineer' as DesignationId;
const ENG_LEAD = 'des-eng-lead' as DesignationId;
const HEAD_OF_PEOPLE = 'des-head-people' as DesignationId;

async function signedIn(persona: 'admin' | 'manager' | 'staff' = 'admin') {
  const adapter = await createTestMockAdapter();
  await adapter.services.auth.loginAsPersona(persona);
  return adapter;
}

describe('designations reads', () => {
  it.each(['admin', 'manager', 'staff'] as const)('%s can list and get', async (persona) => {
    const { services } = await signedIn(persona);
    const page = await services.designations.list({});
    // Default order: most senior first.
    expect(page.items.map((d) => d.code)).toEqual(['HOP', 'ENGL', 'ACC', 'SWE']);
    expect((await services.designations.get(ENGINEER)).employeeCount).toBe(4);
    expect(await services.designations.listAll({ status: 'ACTIVE' })).toHaveLength(4);
  });

  it('filters by level and search', async () => {
    const { services } = await signedIn('staff');
    expect((await services.designations.list({ level: 2 })).items).toHaveLength(2);
    expect((await services.designations.list({ q: 'lead' })).items.map((d) => d.code)).toEqual([
      'ENGL',
    ]);
  });
});

describe('designations writes', () => {
  it.each(['manager', 'staff'] as const)('%s is forbidden', async (persona) => {
    const { services } = await signedIn(persona);
    await expectAppError(
      services.designations.create({ code: 'X1', title: 'X', level: 1, parentId: null }),
      { kind: 'forbidden' },
    );
    await expectAppError(services.designations.deactivate(ENGINEER, { version: 1 }), {
      kind: 'forbidden',
    });
  });

  it('creates under a parent, audits, and rejects duplicate codes', async () => {
    const { services, db } = await signedIn();
    const intern = await services.designations.create({
      code: 'int',
      title: 'Intern',
      level: 1,
      parentId: ENGINEER,
    });
    expect(intern).toMatchObject({ code: 'INT', parent: { id: ENGINEER, level: 2 } });
    expect(db.get('auditLogs').at(-1)?.action).toBe('DESIGNATION_CREATED');
    await expectAppError(
      services.designations.create({ code: 'SWE', title: 'Dup', level: 1, parentId: null }),
      { kind: 'validation' },
    );
  });

  it('rejects cycles', async () => {
    const { services } = await signedIn();
    const eng = await services.designations.get(ENGINEER);
    await services.designations.update(ENGINEER, {
      code: eng.code,
      title: eng.title,
      level: eng.level,
      parentId: ENG_LEAD,
      version: eng.version,
    });
    const lead = await services.designations.get(ENG_LEAD);
    const error = await services.designations
      .update(ENG_LEAD, {
        code: lead.code,
        title: lead.title,
        level: lead.level,
        parentId: ENGINEER,
        version: lead.version,
      })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      kind: 'validation',
      fieldErrors: [expect.objectContaining({ field: 'parentId' })],
    });
  });

  it('cascades a retitle to employees', async () => {
    const { services, db } = await signedIn();
    await services.designations.update(ENGINEER, {
      code: 'SWE',
      title: 'Software Developer',
      level: 3,
      parentId: null,
      version: 1,
    });
    expect(db.findById('employees', FIXTURE_IDS.employees.staff)?.designation).toMatchObject({
      title: 'Software Developer',
      level: 3,
    });
  });

  it('refuses to deactivate a designation held by active employees', async () => {
    const { services, db } = await signedIn();
    await expectAppError(services.designations.deactivate(ENGINEER, { version: 1 }), {
      kind: 'conflict',
      code: 'INVALID_STATE_TRANSITION',
    });
    db.update('employees', FIXTURE_IDS.employees.admin, { employmentStatus: 'INACTIVE' });
    const off = await services.designations.deactivate(HEAD_OF_PEOPLE, { version: 1 });
    expect(off.status).toBe('INACTIVE');
    expect(db.get('auditLogs').at(-1)?.action).toBe('DESIGNATION_DEACTIVATED');
    await expectAppError(services.designations.deactivate(HEAD_OF_PEOPLE, { version: 2 }), {
      code: 'INVALID_STATE_TRANSITION',
    });
    expect((await services.designations.activate(HEAD_OF_PEOPLE, { version: 2 })).status).toBe(
      'ACTIVE',
    );
  });
});
