import type {
  HrmsServices,
  LeavePreviewInput,
  UpdateCompanySettingsInput,
} from '@hrms/data-access';
import type { CompanySettings, PersonaKey } from '@hrms/domain';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FIXTURE_IDS,
  FIXTURE_LEAVE_IDS,
  createAttendanceFixture,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '../testing';
import type { TestMockAdapter } from '../testing';

let adapter: TestMockAdapter | undefined;
let s: HrmsServices;

async function setup(seed = () => createFixtureDataset(createLeaveFixture())): Promise<void> {
  adapter = await createTestMockAdapter({ seed });
  s = adapter.services;
}

afterEach(() => {
  adapter?.dispose();
  adapter = undefined;
});

const as = (persona: PersonaKey) => s.auth.loginAsPersona(persona);

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a rejection');
}

function inputFrom(
  settings: CompanySettings,
  patch: Partial<UpdateCompanySettingsInput> = {},
): UpdateCompanySettingsInput {
  return {
    name: settings.name,
    timeZone: settings.timeZone,
    countryCode: settings.countryCode,
    leaveYearStartMonth: settings.leaveYearStartMonth,
    weekendDays: [...settings.weekendDays],
    weekStartsOn: settings.weekStartsOn,
    version: settings.version,
    ...patch,
  };
}

/** Monday 14 – Friday 18 Dec 2026: five working days with a Sat/Sun weekend. */
const CASUAL_WEEK: LeavePreviewInput = {
  leaveTypeId: FIXTURE_LEAVE_IDS.types.casual,
  startDate: '2026-12-14',
  endDate: '2026-12-18',
  startSession: 'FULL',
  endSession: 'FULL',
};

describe('settings.getCompany / getApprovalPolicy', () => {
  it('every signed-in persona can read the company settings', async () => {
    await setup();
    for (const persona of ['admin', 'manager', 'staff'] as const) {
      await as(persona);
      const settings = await s.settings.getCompany();
      expect(settings.weekendDays).toEqual([6, 7]);
      expect(settings.workweek).toEqual([1, 2, 3, 4, 5]);
      expect(settings.weekStartsOn).toBe(1);
      expect(await s.settings.getApprovalPolicy()).toEqual({
        subject: 'LEAVE',
        steps: ['REPORTING_MANAGER', 'ORG_ADMIN'],
      });
    }
  });

  it('signed out → unauthenticated', async () => {
    await setup();
    expect(await rejection(s.settings.getCompany())).toMatchObject({ kind: 'unauthenticated' });
  });
});

describe('settings.updateCompany', () => {
  it('admin updates the settings: version bump, derived workweek, organization mirror, audit', async () => {
    await setup();
    await as('admin');
    const before = await s.settings.getCompany();
    const saved = await s.settings.updateCompany(
      inputFrom(before, {
        name: '  Lumen Works Ltd  ',
        timeZone: 'Europe/Berlin',
        countryCode: 'de',
        leaveYearStartMonth: 4,
        weekendDays: [7, 5],
        weekStartsOn: 7,
      }),
    );
    expect(saved).toMatchObject({
      name: 'Lumen Works Ltd',
      timeZone: 'Europe/Berlin',
      countryCode: 'DE',
      leaveYearStartMonth: 4,
      weekendDays: [5, 7],
      workweek: [1, 2, 3, 4, 6],
      weekStartsOn: 7,
      version: before.version + 1,
    });
    expect(await s.settings.getCompany()).toEqual(saved);
    expect(adapter?.db.data.organization).toMatchObject({
      name: 'Lumen Works Ltd',
      timeZone: 'Europe/Berlin',
      countryCode: 'DE',
      leaveYearStartMonth: 4,
    });
    const audit = adapter?.db.data.auditLogs.at(-1);
    expect(audit).toMatchObject({ action: 'SETTINGS_UPDATED', entityType: 'SETTINGS' });
    expect(audit?.changes.map((c) => c.field)).toEqual(
      expect.arrayContaining(['name', 'weekendDays', 'workweek', 'weekStartsOn']),
    );
  });

  it.each(['manager', 'staff'] as const)('%s → forbidden', async (persona) => {
    await setup();
    await as(persona);
    const settings = await s.settings.getCompany();
    expect(await rejection(s.settings.updateCompany(inputFrom(settings)))).toMatchObject({
      kind: 'forbidden',
      code: 'FORBIDDEN',
    });
  });

  it('a stale version → VERSION_CONFLICT and nothing changes', async () => {
    await setup();
    await as('admin');
    const stale = await s.settings.getCompany();
    await s.settings.updateCompany(inputFrom(stale, { name: 'First edit' }));
    expect(
      await rejection(s.settings.updateCompany(inputFrom(stale, { name: 'Second edit' }))),
    ).toMatchObject({ kind: 'conflict', code: 'VERSION_CONFLICT' });
    expect((await s.settings.getCompany()).name).toBe('First edit');
  });

  it.each([
    ['name', { name: '   ' }],
    ['timeZone', { timeZone: 'Mars/Olympus' }],
    ['countryCode', { countryCode: 'IND' }],
    ['leaveYearStartMonth', { leaveYearStartMonth: 13 }],
    ['weekendDays', { weekendDays: [1, 2, 3, 4, 5, 6, 7] }],
    ['weekendDays', { weekendDays: [6, 6] }],
    ['weekStartsOn', { weekStartsOn: 0 }],
  ] as const)('rejects an invalid %s', async (field, patch) => {
    await setup();
    await as('admin');
    const settings = await s.settings.getCompany();
    const error = await rejection(
      s.settings.updateCompany(inputFrom(settings, patch as Partial<UpdateCompanySettingsInput>)),
    );
    expect(error).toMatchObject({ kind: 'validation', fieldErrors: [{ field }] });
    expect((await s.settings.getCompany()).version).toBe(settings.version);
  });

  it('allows an empty weekend (every day a working day)', async () => {
    await setup();
    await as('admin');
    const saved = await s.settings.updateCompany(
      inputFrom(await s.settings.getCompany(), { weekendDays: [] }),
    );
    expect(saved.workweek).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('B27 done-when: weekend days drive leave day counts and attendance evaluation', () => {
  it('a Friday weekend shortens the leave preview by one day', async () => {
    await setup();
    await as('staff');
    expect((await s.leave.preview(CASUAL_WEEK)).days).toBe(5);

    await as('admin');
    await s.settings.updateCompany(
      inputFrom(await s.settings.getCompany(), { weekendDays: [5, 6, 7] }),
    );

    await as('staff');
    const preview = await s.leave.preview(CASUAL_WEEK);
    expect(preview.days).toBe(4);
    expect(preview.breakdown.find((d) => d.date === '2026-12-18')?.counted).toBe(0);
  });

  it('a Friday weekend turns a past absence into a weekly off', async () => {
    await setup(() => createAttendanceFixture());
    await as('admin');
    const range = { from: '2026-12-03', to: '2026-12-04' };
    const morgan = FIXTURE_IDS.employees.morganHale;
    const friday = async () =>
      (await s.attendance.employeeHistory(morgan, range)).find((d) => d.date === '2026-12-04');
    // Morgan has no records: a working Friday in the past is ABSENT.
    expect(await friday()).toMatchObject({ status: 'ABSENT', isWorkingDay: true });
    const before = await s.attendance.employeeMonthSummary(morgan, '2026-12');

    await s.settings.updateCompany(
      inputFrom(await s.settings.getCompany(), { weekendDays: [5, 6, 7] }),
    );
    expect(await friday()).toMatchObject({ status: 'WEEKLY_OFF', isWorkingDay: false });
    const after = await s.attendance.employeeMonthSummary(morgan, '2026-12');
    expect(after.workingDays).toBe(before.workingDays - 1);
    expect(after.absent).toBe(before.absent - 1);
    expect(after.weeklyOff).toBe(before.weeklyOff + 1);
  });

  it('a Monday weekend means a 10:00 check-in is no longer late', async () => {
    await setup(() => createAttendanceFixture());
    await as('admin');
    await s.settings.updateCompany(
      inputFrom(await s.settings.getCompany(), { weekendDays: [1, 6, 7] }),
    );
    await as('staff');
    const record = await s.attendance.checkIn();
    expect(record.lateMinutes).toBe(0);
  });

  it('on a working Monday the same check-in is 30 minutes late', async () => {
    await setup(() => createAttendanceFixture());
    await as('staff');
    const record = await s.attendance.checkIn();
    expect(record.lateMinutes).toBe(30);
  });

  it('approved leave on a day that becomes a weekend no longer shows on attendance', async () => {
    await setup(() => ({ ...createAttendanceFixture(), ...createLeaveFixture() }));
    // Jordan applies for Thu 10 – Fri 11 Dec; Sam then an admin approve.
    await as('staff');
    const request = await s.leave.apply({
      ...CASUAL_WEEK,
      startDate: '2026-12-10',
      endDate: '2026-12-11',
      reason: 'Trip',
    });
    await as('manager');
    const step1 = await s.leave.approve(request.id, { comment: null, version: request.version });
    await as('admin');
    await s.leave.approve(request.id, { comment: null, version: step1.version });
    const jordan = FIXTURE_IDS.employees.staff;
    const range = { from: '2026-12-10', to: '2026-12-11' };
    const leaveDays = async () =>
      (await s.attendance.employeeHistory(jordan, range)).filter((d) => d.leave !== null).length;
    expect(await leaveDays()).toBe(2);

    await s.settings.updateCompany(
      inputFrom(await s.settings.getCompany(), { weekendDays: [5, 6, 7] }),
    );
    // The memoized leave index is keyed on the weekend days, so the change shows at once.
    expect(await leaveDays()).toBe(1);
  });
});

describe('B17 open check: a new holiday changes leave day counts', () => {
  it('creating a holiday inside the range shortens the leave preview', async () => {
    await setup();
    await as('staff');
    expect((await s.leave.preview(CASUAL_WEEK)).days).toBe(5);

    await as('admin');
    await s.holidays.create({
      date: '2026-12-16',
      name: 'Founders’ Day',
      type: 'PUBLIC',
      description: null,
    });

    await as('staff');
    const preview = await s.leave.preview(CASUAL_WEEK);
    expect(preview.days).toBe(4);
    expect(preview.breakdown.find((d) => d.date === '2026-12-16')?.counted).toBe(0);
  });
});
