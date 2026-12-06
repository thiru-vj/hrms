import type { CreateEmployeeInput, EmployeeListQuery, HrmsServices } from '@hrms/data-access';
import type { PersonaKey } from '@hrms/domain';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_IDS, createTestMockAdapter } from '../testing';
import type { TestMockAdapter } from '../testing';

const E = FIXTURE_IDS.employees;
const D = FIXTURE_IDS.departments;

let adapter: TestMockAdapter;
let services: HrmsServices;

beforeEach(async () => {
  adapter = await createTestMockAdapter();
  services = adapter.services;
});

afterEach(() => {
  adapter.dispose();
});

async function as(persona: PersonaKey): Promise<HrmsServices> {
  await services.auth.loginAsPersona(persona);
  return services;
}

async function rejection(promise: Promise<unknown>): Promise<Record<string, unknown>> {
  try {
    await promise;
  } catch (error) {
    return error as Record<string, unknown>;
  }
  throw new Error('expected the call to reject');
}

function newEmployee(overrides: Partial<CreateEmployeeInput> = {}): CreateEmployeeInput {
  return {
    firstName: 'Avery',
    lastName: 'Quinn',
    workEmail: 'avery.quinn@lumenworks.demo',
    personalEmail: null,
    phone: null,
    dateOfBirth: null,
    gender: null,
    address: null,
    emergencyContact: null,
    departmentId: D.engineering,
    designationId: null,
    reportingManagerId: E.manager,
    employmentType: 'FULL_TIME',
    dateOfJoining: '2026-12-01',
    timeZone: null,
    workScheduleId: null,
    roles: ['STAFF'],
    ...overrides,
  };
}

const ids = async (query: EmployeeListQuery) =>
  (await services.employees.list(query)).items.map((e) => e.id);

describe('employees.list scope', () => {
  it('Admin sees the whole organization', async () => {
    await as('admin');
    const page = await services.employees.list({});
    expect(page.page.totalElements).toBe(7);
  });

  it('Manager sees only direct reports, even when filtering for others', async () => {
    await as('manager');
    const team = await ids({});
    expect(team.sort()).toEqual(
      [E.staff, E.rileyChen, E.taylorBrooks, E.caseyDiaz].map(String).sort(),
    );
    // A hand-edited URL asking for another department or manager finds nothing extra.
    expect(await ids({ departmentId: D.finance })).toEqual([]);
    expect(await ids({ managerId: E.admin })).toEqual([]);
    expect(await ids({ q: 'Morgan' })).toEqual([]);
  });

  it('Staff is forbidden', async () => {
    await as('staff');
    expect(await rejection(services.employees.list({}))).toMatchObject({ kind: 'forbidden' });
  });

  it('signed out is unauthenticated', async () => {
    expect(await rejection(services.employees.list({}))).toMatchObject({
      kind: 'unauthenticated',
    });
  });
});

describe('employees.list query', () => {
  beforeEach(async () => {
    await as('admin');
  });

  it('searches name, code and email (case-insensitive)', async () => {
    expect(await ids({ q: 'riley' })).toEqual([E.rileyChen]);
    expect(await ids({ q: 'EMP-00007' })).toEqual([E.morganHale]);
    expect(await ids({ q: 'casey.diaz@' })).toEqual([E.caseyDiaz]);
  });

  it('filters by department, designation, status, type and manager', async () => {
    expect(await ids({ departmentId: D.finance })).toEqual([E.morganHale]);
    expect((await ids({ designationId: 'des-engineer' as never })).length).toBe(4);
    expect((await ids({ managerId: E.admin })).sort()).toEqual([E.manager, E.morganHale].sort());
    expect(await ids({ status: 'INACTIVE' })).toEqual([]);
    expect(await ids({ employmentType: 'CONTRACT' })).toEqual([]);
  });

  it('sorts by last name by default and by any sort field', async () => {
    const byName = await services.employees.list({});
    expect(byName.items.map((e) => e.lastName)).toEqual([
      'Brooks',
      'Chen',
      'Diaz',
      'Hale',
      'Lee',
      'Morgan',
      'Patel',
    ]);
    const byCode = await services.employees.list({
      sort: [{ field: 'employeeCode', direction: 'desc' }],
    });
    expect(byCode.items[0]?.employeeCode).toBe('EMP-00007');
    const byDept = await services.employees.list({
      sort: [{ field: 'department', direction: 'asc' }],
    });
    expect(byDept.items[0]?.department?.name).toBe('Engineering');
  });
});

describe('employees.get / team', () => {
  it('Manager can open a direct report and themself, not others', async () => {
    await as('manager');
    expect((await services.employees.get(E.staff)).fullName).toBe('Jordan Lee');
    expect((await services.employees.get(E.manager)).directReportCount).toBe(4);
    expect(await rejection(services.employees.get(E.morganHale))).toMatchObject({
      kind: 'not_found',
    });
  });

  it('Staff can only open themself', async () => {
    await as('staff');
    expect((await services.employees.get(E.staff)).id).toBe(E.staff);
    expect(await rejection(services.employees.get(E.rileyChen))).toMatchObject({
      kind: 'not_found',
    });
  });

  it('team lists direct reports', async () => {
    await as('admin');
    const team = await services.employees.team(E.admin);
    expect(team.items.map((e) => e.fullName).sort()).toEqual(['Morgan Hale', 'Sam Patel']);
  });

  it('lookups returns active departments and designations, staff forbidden', async () => {
    await as('manager');
    const lookups = await services.employees.lookups();
    expect(lookups.departments.map((d) => d.name)).toEqual([
      'Engineering',
      'Finance',
      'Human Resources',
    ]);
    expect(lookups.designations).toHaveLength(4);
    await as('staff');
    expect(await rejection(services.employees.lookups())).toMatchObject({ kind: 'forbidden' });
  });
});

describe('employees.create', () => {
  it('creates the employee, a login account and the next EMP code; audits and notifies', async () => {
    await as('admin');
    const created = await services.employees.create(newEmployee());
    expect(created).toMatchObject({
      employeeCode: 'EMP-00008',
      fullName: 'Avery Quinn',
      employmentStatus: 'ACTIVE',
      department: { id: D.engineering, name: 'Engineering' },
      manager: { id: E.manager, fullName: 'Sam Patel' },
      roles: ['STAFF'],
      version: 1,
    });
    const second = await services.employees.create(
      newEmployee({ workEmail: 'second@lumenworks.demo' }),
    );
    expect(second.employeeCode).toBe('EMP-00009');

    const db = adapter.db.data;
    expect(db.users.find((u) => u.employeeId === created.id)).toMatchObject({
      email: 'avery.quinn@lumenworks.demo',
      status: 'PENDING_ACTIVATION',
    });
    expect(db.auditLogs.some((a) => a.action === 'EMPLOYEE_CREATED')).toBe(true);
    expect(
      db.notifications.some(
        (n) => n.recipientUserId === 'usr-sam-patel' && n.type === 'EMPLOYEE_ONBOARDED',
      ),
    ).toBe(true);
    // The manager now sees the new hire.
    await as('manager');
    expect(await ids({})).toContain(created.id);
  });

  it('rejects a duplicate work email on the workEmail field (any case)', async () => {
    await as('admin');
    const error = await rejection(
      services.employees.create(newEmployee({ workEmail: 'Jordan.Lee@lumenworks.demo' })),
    );
    expect(error).toMatchObject({
      kind: 'conflict',
      code: 'EMAIL_ALREADY_EXISTS',
      fieldErrors: [{ field: 'workEmail' }],
    });
  });

  it('rejects unknown departments and inactive managers', async () => {
    await as('admin');
    expect(
      await rejection(services.employees.create(newEmployee({ departmentId: 'dep-x' as never }))),
    ).toMatchObject({ code: 'VALIDATION_ERROR', fieldErrors: [{ field: 'departmentId' }] });
    const hale = await services.employees.get(E.morganHale);
    await services.employees.deactivate(E.morganHale, {
      status: 'INACTIVE',
      exitDate: '2026-12-07',
      reason: 'Left',
      version: hale.version,
    });
    expect(
      await rejection(services.employees.create(newEmployee({ reportingManagerId: E.morganHale }))),
    ).toMatchObject({ code: 'EMPLOYEE_INACTIVE', fieldErrors: [{ field: 'reportingManagerId' }] });
  });

  it('Manager and Staff cannot create', async () => {
    for (const persona of ['manager', 'staff'] as const) {
      await as(persona);
      expect(await rejection(services.employees.create(newEmployee()))).toMatchObject({
        kind: 'forbidden',
      });
    }
  });
});

describe('employees.update', () => {
  it('updates, bumps the version, syncs the login account and the reports’ manager refs', async () => {
    await as('admin');
    const sam = await services.employees.get(E.manager);
    const { id: _id, ...rest } = sam;
    const updated = await services.employees.update(E.manager, {
      ...rest,
      departmentId: sam.department?.id ?? null,
      designationId: sam.designation?.id ?? null,
      firstName: 'Samuel',
      workEmail: 'samuel.patel@lumenworks.demo',
    });
    expect(updated).toMatchObject({ fullName: 'Samuel Patel', version: sam.version + 1 });
    expect(adapter.db.findById('users', 'usr-sam-patel')).toMatchObject({
      email: 'samuel.patel@lumenworks.demo',
      displayName: 'Samuel Patel',
    });
    expect((await services.employees.get(E.staff)).manager?.fullName).toBe('Samuel Patel');
    expect(adapter.db.data.auditLogs.at(-1)).toMatchObject({
      action: 'EMPLOYEE_UPDATED',
      changes: expect.arrayContaining([
        { field: 'firstName', before: 'Sam', after: 'Samuel' },
      ]) as unknown,
    });
  });

  it('a stale version is a VERSION_CONFLICT', async () => {
    await as('admin');
    const jordan = await services.employees.get(E.staff);
    const input = {
      ...jordan,
      departmentId: jordan.department?.id ?? null,
      designationId: jordan.designation?.id ?? null,
    };
    await services.employees.update(E.staff, { ...input, phone: '+91 98765 43210' });
    expect(await rejection(services.employees.update(E.staff, input))).toMatchObject({
      kind: 'conflict',
      code: 'VERSION_CONFLICT',
    });
  });

  it('cannot take another employee’s work email', async () => {
    await as('admin');
    const jordan = await services.employees.get(E.staff);
    expect(
      await rejection(
        services.employees.update(E.staff, {
          ...jordan,
          departmentId: null,
          designationId: null,
          workEmail: 'riley.chen@lumenworks.demo',
        }),
      ),
    ).toMatchObject({ code: 'EMAIL_ALREADY_EXISTS', fieldErrors: [{ field: 'workEmail' }] });
  });
});

describe('employees lifecycle', () => {
  it('deactivate disables the account and records the reason; activate restores it', async () => {
    await as('admin');
    const riley = await services.employees.get(E.rileyChen);
    const inactive = await services.employees.deactivate(E.rileyChen, {
      status: 'TERMINATED',
      exitDate: '2026-12-07',
      reason: 'Contract ended',
      version: riley.version,
    });
    expect(inactive).toMatchObject({ employmentStatus: 'TERMINATED', dateOfExit: '2026-12-07' });
    expect(adapter.db.findById('users', 'usr-riley-chen')?.status).toBe('DISABLED');
    const audit = adapter.db.data.auditLogs.at(-1);
    expect(audit?.action).toBe('EMPLOYEE_DEACTIVATED');
    expect(audit?.changes).toContainEqual({
      field: 'reason',
      before: null,
      after: 'Contract ended',
    });

    expect(
      await rejection(
        services.employees.deactivate(E.rileyChen, {
          status: 'INACTIVE',
          exitDate: '2026-12-07',
          reason: 'Again',
          version: inactive.version,
        }),
      ),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });

    const active = await services.employees.activate(E.rileyChen, { version: inactive.version });
    expect(active).toMatchObject({ employmentStatus: 'ACTIVE', dateOfExit: null });
    expect(adapter.db.findById('users', 'usr-riley-chen')?.status).toBe('ACTIVE');
    expect(
      await rejection(services.employees.activate(E.rileyChen, { version: active.version })),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });

  it('on notice keeps the account; reason and own account are checked', async () => {
    await as('admin');
    const casey = await services.employees.get(E.caseyDiaz);
    const base = { exitDate: '2027-01-31', reason: 'Resigned', version: casey.version };
    expect(
      await rejection(
        services.employees.deactivate(E.caseyDiaz, { ...base, status: 'ON_NOTICE', reason: ' ' }),
      ),
    ).toMatchObject({ fieldErrors: [{ field: 'reason' }] });
    const onNotice = await services.employees.deactivate(E.caseyDiaz, {
      ...base,
      status: 'ON_NOTICE',
    });
    expect(onNotice.employmentStatus).toBe('ON_NOTICE');
    expect(adapter.db.findById('users', 'usr-casey-diaz')?.status).toBe('ACTIVE');

    const alex = await services.employees.get(E.admin);
    expect(
      await rejection(
        services.employees.deactivate(E.admin, {
          ...base,
          status: 'INACTIVE',
          version: alex.version,
        }),
      ),
    ).toMatchObject({ kind: 'validation' });
  });

  it('Manager cannot deactivate a direct report', async () => {
    await as('manager');
    expect(
      await rejection(
        services.employees.deactivate(E.staff, {
          status: 'INACTIVE',
          exitDate: '2026-12-07',
          reason: 'x',
          version: 1,
        }),
      ),
    ).toMatchObject({ kind: 'forbidden' });
  });
});

describe('employees.assignManager / assignRoles', () => {
  it('rejects a reporting cycle on managerId', async () => {
    await as('admin');
    const sam = await services.employees.get(E.manager);
    expect(
      await rejection(
        services.employees.assignManager(E.manager, { managerId: E.staff, version: sam.version }),
      ),
    ).toMatchObject({ code: 'MANAGER_CYCLE', fieldErrors: [{ field: 'managerId' }] });
  });

  it('moves an employee to a new manager', async () => {
    await as('admin');
    const hale = await services.employees.get(E.morganHale);
    const moved = await services.employees.assignManager(E.morganHale, {
      managerId: E.manager,
      version: hale.version,
    });
    expect(moved.manager?.id).toBe(E.manager);
    await as('manager');
    expect(await ids({})).toContain(E.morganHale);
  });

  it('assigns roles to the employee and the login account; admins keep their own Admin role', async () => {
    await as('admin');
    const jordan = await services.employees.get(E.staff);
    const updated = await services.employees.assignRoles(E.staff, {
      roles: ['MANAGER', 'STAFF'],
      version: jordan.version,
    });
    expect(updated.roles).toEqual(['MANAGER', 'STAFF']);
    expect(adapter.db.findById('users', 'usr-jordan-lee')?.roles).toEqual(['MANAGER', 'STAFF']);
    const alex = await services.employees.get(E.admin);
    expect(
      await rejection(
        services.employees.assignRoles(E.admin, { roles: ['STAFF'], version: alex.version }),
      ),
    ).toMatchObject({ fieldErrors: [{ field: 'roles' }] });
  });
});
