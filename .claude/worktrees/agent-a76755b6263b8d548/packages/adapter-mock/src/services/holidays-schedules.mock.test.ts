import { expectAppError } from '@hrms/data-access/testing';
import type { CreateScheduleInput } from '@hrms/data-access';
import { describe, expect, it } from 'vitest';
import {
  FIXTURE_IDS,
  FIXTURE_ORG_IDS,
  createFixtureDataset,
  createTestMockAdapter,
  fixtureOrgExtras,
} from '../testing';

async function signedIn(persona: 'admin' | 'manager' | 'staff' = 'admin') {
  const adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(fixtureOrgExtras()),
  });
  await adapter.services.auth.loginAsPersona(persona);
  return adapter;
}

describe('holidays', () => {
  it.each(['admin', 'manager', 'staff'] as const)('%s reads a year and a range', async (p) => {
    const { services } = await signedIn(p);
    expect((await services.holidays.list({ year: 2026 })).map((h) => h.date)).toEqual([
      '2026-08-14',
      '2026-12-24',
    ]);
    expect(await services.holidays.list({ year: 2026, type: 'OPTIONAL' })).toEqual([]);
    const range = await services.holidays.range('2026-12-01', '2027-01-31');
    expect(range.map((h) => h.name)).toEqual(['Year-end Holiday', "New Year's Day"]);
  });

  it('rejects an inverted range', async () => {
    const { services } = await signedIn('staff');
    await expectAppError(services.holidays.range('2027-01-31', '2026-12-01'), {
      code: 'INVALID_DATE_RANGE',
    });
  });

  it.each(['manager', 'staff'] as const)('%s cannot write', async (p) => {
    const { services } = await signedIn(p);
    await expectAppError(
      services.holidays.create({
        date: '2026-12-28',
        name: 'Extra',
        type: 'PUBLIC',
        description: null,
      }),
      { kind: 'forbidden' },
    );
    await expectAppError(services.holidays.delete(FIXTURE_ORG_IDS.holidays.yearEnd), {
      kind: 'forbidden',
    });
  });

  it('creates, announces, updates and deletes with audit', async () => {
    const { services, db } = await signedIn();
    const created = await services.holidays.create({
      date: '2026-12-28',
      name: ' Winter Break ',
      type: 'OPTIONAL',
      description: '',
    });
    expect(created).toMatchObject({ name: 'Winter Break', description: null, version: 1 });
    const announced = db.get('notifications').filter((n) => n.type === 'HOLIDAY_ANNOUNCED');
    expect(announced).toHaveLength(7);
    expect(announced[0]?.link).toEqual({ entityType: 'HOLIDAY', entityId: created.id });

    const updated = await services.holidays.update(created.id, {
      date: '2026-12-29',
      name: 'Winter Break',
      type: 'PUBLIC',
      description: null,
      version: 1,
    });
    expect(updated).toMatchObject({ date: '2026-12-29', version: 2 });
    await services.holidays.delete(created.id);
    expect(db.findById('holidays', created.id)).toBeUndefined();
    expect(db.get('auditLogs').map((a) => a.action)).toEqual(
      expect.arrayContaining(['HOLIDAY_CREATED', 'HOLIDAY_UPDATED', 'HOLIDAY_DELETED']),
    );
  });

  it('does not announce past holidays and refuses duplicate dates', async () => {
    const { services, db } = await signedIn();
    await services.holidays.create({
      date: '2026-01-26',
      name: 'Past',
      type: 'PUBLIC',
      description: null,
    });
    expect(db.get('notifications')).toHaveLength(0);
    const error = await services.holidays
      .create({ date: '2026-12-24', name: 'Dup', type: 'PUBLIC', description: null })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      kind: 'validation',
      fieldErrors: [expect.objectContaining({ field: 'date' })],
    });
    await expectAppError(services.holidays.get('hol-nope' as never), { kind: 'not_found' });
  });
});

const NIGHT: CreateScheduleInput = {
  name: 'Night',
  startTime: '22:00',
  endTime: '06:00',
  graceMinutes: 15,
  workingDays: [5, 1, 2],
  isDefault: false,
};

describe('schedules', () => {
  it.each(['admin', 'manager', 'staff'] as const)('%s reads the schedules', async (p) => {
    const { services } = await signedIn(p);
    const list = await services.schedules.list();
    expect(list.map((s) => [s.name, s.isDefault, s.assignedCount])).toEqual([
      ['General', true, 7],
      ['Early', false, 0],
    ]);
    expect((await services.schedules.get(FIXTURE_ORG_IDS.schedules.early)).name).toBe('Early');
  });

  it.each(['manager', 'staff'] as const)('%s cannot write or assign', async (p) => {
    const { services } = await signedIn(p);
    await expectAppError(services.schedules.create(NIGHT), { kind: 'forbidden' });
    await expectAppError(
      services.schedules.assign(FIXTURE_IDS.employees.staff, {
        scheduleId: FIXTURE_ORG_IDS.schedules.early,
        effectiveFrom: '2026-12-08',
      }),
      { kind: 'forbidden' },
    );
  });

  it('creates with sorted days and validates the input', async () => {
    const { services, db } = await signedIn();
    const night = await services.schedules.create(NIGHT);
    expect(night).toMatchObject({ workingDays: [1, 2, 5], isDefault: false, assignedCount: 0 });
    expect(db.get('auditLogs').at(-1)?.action).toBe('SCHEDULE_CREATED');
    await expectAppError(services.schedules.create({ ...NIGHT, name: 'general' }), {
      kind: 'validation',
    });
    await expectAppError(services.schedules.create({ ...NIGHT, name: 'X', workingDays: [] }), {
      kind: 'validation',
    });
    await expectAppError(
      services.schedules.create({ ...NIGHT, name: 'Y', startTime: '09:00', endTime: '09:00' }),
      { kind: 'validation' },
    );
  });

  it('keeps exactly one default and syncs the settings', async () => {
    const { services, db } = await signedIn();
    const early = await services.schedules.get(FIXTURE_ORG_IDS.schedules.early);
    await services.schedules.update(early.id, { ...early, isDefault: true, version: 1 });
    const list = await services.schedules.list();
    expect(list.filter((s) => s.isDefault).map((s) => s.id)).toEqual([early.id]);
    expect(db.data.settings.defaultScheduleId).toBe(early.id);
    const again = await services.schedules.get(early.id);
    const error = await services.schedules
      .update(early.id, { ...again, isDefault: false, version: again.version })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ fieldErrors: [expect.objectContaining({ field: 'isDefault' })] });
  });

  it('cascades a rename to employees and assignments', async () => {
    const { services, db } = await signedIn();
    const general = await services.schedules.get(FIXTURE_ORG_IDS.schedules.general);
    await services.schedules.update(general.id, { ...general, name: 'Standard', version: 1 });
    expect(db.findById('employees', FIXTURE_IDS.employees.staff)?.workSchedule?.name).toBe(
      'Standard',
    );
    expect(
      (await services.schedules.assignments(FIXTURE_IDS.employees.staff))[0]?.schedule.name,
    ).toBe('Standard');
  });

  it('assign closes the open assignment and updates the employee when in effect', async () => {
    const { services, db } = await signedIn();
    const staff = FIXTURE_IDS.employees.staff;
    const a = await services.schedules.assign(staff, {
      scheduleId: FIXTURE_ORG_IDS.schedules.early,
      effectiveFrom: '2026-12-07',
    });
    expect(a).toMatchObject({ effectiveFrom: '2026-12-07', effectiveTo: null });
    const history = await services.schedules.assignments(staff);
    expect(history.map((h) => [h.schedule.name, h.effectiveFrom, h.effectiveTo])).toEqual([
      ['Early', '2026-12-07', null],
      ['General', '2023-02-01', '2026-12-06'],
    ]);
    expect(db.findById('employees', staff)?.workSchedule?.name).toBe('Early');
    expect(db.get('auditLogs').at(-1)).toMatchObject({
      action: 'SCHEDULE_ASSIGNED',
      entityId: staff,
    });

    // A future assignment does not change the current schedule, and a later re-plan replaces it.
    await services.schedules.assign(staff, {
      scheduleId: FIXTURE_ORG_IDS.schedules.general,
      effectiveFrom: '2027-01-04',
    });
    expect(db.findById('employees', staff)?.workSchedule?.name).toBe('Early');
    await services.schedules.assign(staff, {
      scheduleId: FIXTURE_ORG_IDS.schedules.general,
      effectiveFrom: '2027-01-01',
    });
    expect((await services.schedules.assignments(staff)).map((h) => h.effectiveFrom)).toEqual([
      '2027-01-01',
      '2026-12-07',
      '2023-02-01',
    ]);
  });

  it('assignments are visible to self, manager and admin only', async () => {
    const staffAdapter = await signedIn('staff');
    expect(
      await staffAdapter.services.schedules.assignments(FIXTURE_IDS.employees.staff),
    ).toHaveLength(1);
    await expectAppError(
      staffAdapter.services.schedules.assignments(FIXTURE_IDS.employees.rileyChen),
      { kind: 'not_found' },
    );
    const manager = await signedIn('manager');
    expect(
      await manager.services.schedules.assignments(FIXTURE_IDS.employees.rileyChen),
    ).toHaveLength(1);
    await expectAppError(manager.services.schedules.assignments(FIXTURE_IDS.employees.morganHale), {
      kind: 'not_found',
    });
  });
});
