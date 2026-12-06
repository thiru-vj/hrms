import { isAppError } from '@hrms/data-access';
import type { AppError } from '@hrms/data-access';
import { evaluateDay } from '@hrms/domain';
import type { PersonaKey } from '@hrms/domain';
import { generateDemoDataset } from '@hrms/mock-data';
import { describe, expect, it } from 'vitest';
import {
  FIXTURE_HOLIDAY_DATE,
  FIXTURE_IDS,
  createAttendanceFixture,
  createTestMockAdapter,
} from '../testing';

const { staff, admin, rileyChen, taylorBrooks, morganHale } = FIXTURE_IDS.employees;

async function setup(persona: PersonaKey | null = 'staff') {
  const adapter = await createTestMockAdapter({ seed: () => createAttendanceFixture() });
  if (persona) await adapter.services.auth.loginAsPersona(persona);
  return adapter;
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error;
    throw error;
  }
  throw new Error('expected a rejection');
}

describe('attendance.today / checkIn / checkOut', () => {
  it('Jordan (staff) has no record today and can check in', async () => {
    const { services } = await setup('staff');
    const today = await services.attendance.today();
    expect(today).toMatchObject({
      date: '2026-12-07',
      zoneId: 'Asia/Kolkata',
      record: null,
      isWorkingDay: true,
      canCheckIn: true,
      canCheckOut: false,
      schedule: { name: 'General', startTime: '09:30' },
    });
  });

  it('Sam (manager) is already checked in: check-in again → DUPLICATE_CHECK_IN', async () => {
    const { services } = await setup('manager');
    const today = await services.attendance.today();
    expect(today.canCheckIn).toBe(false);
    expect(today.canCheckOut).toBe(true);
    const error = await rejection(services.attendance.checkIn());
    expect(error).toMatchObject({ kind: 'conflict', code: 'DUPLICATE_CHECK_IN' });
  });

  it('check-in derives the work date, flags lateness, audits; check-out computes worked time', async () => {
    const { services, db, clock } = await setup('staff');
    // 10:00 local: 30 min after start, beyond the 10 min grace.
    const record = await services.attendance.checkIn();
    expect(record).toMatchObject({
      employeeId: staff,
      workDate: '2026-12-07',
      checkInAt: '2026-12-07T04:30:00.000Z',
      checkOutAt: null,
      lateMinutes: 30,
      status: 'PRESENT',
      source: 'WEB',
    });
    expect((await services.attendance.today()).canCheckOut).toBe(true);

    clock.set('2026-12-07T13:15:00.000Z'); // 18:45 local
    const out = await services.attendance.checkOut();
    expect(out).toMatchObject({ workedMinutes: 525, earlyDepartureMinutes: 0, version: 2 });
    expect(out).toMatchObject(
      evaluateDay(out, out.schedule, 'Asia/Kolkata', {
        now: '2026-12-07T13:15:00.000Z',
        weekendDays: [6, 7],
      }),
    );
    const actions = db.get('auditLogs').map((a) => [a.action, a.entityType]);
    expect(actions).toContainEqual(['ATTENDANCE_CHECKED_IN', 'ATTENDANCE_RECORD']);
    expect(actions).toContainEqual(['ATTENDANCE_CHECKED_OUT', 'ATTENDANCE_RECORD']);

    expect(await rejection(services.attendance.checkOut())).toMatchObject({
      code: 'ALREADY_CHECKED_OUT',
    });
  });

  it('check-out without a check-in → NOT_CHECKED_IN', async () => {
    const { services } = await setup('staff');
    expect(await rejection(services.attendance.checkOut())).toMatchObject({
      kind: 'conflict',
      code: 'NOT_CHECKED_IN',
    });
  });

  it('signed out → unauthenticated', async () => {
    const { services } = await setup(null);
    expect(await rejection(services.attendance.today())).toMatchObject({
      kind: 'unauthenticated',
    });
  });
});

describe('attendance.myHistory / monthSummary', () => {
  it('returns one day per date with records, holidays, weekends and derived absences', async () => {
    const { services } = await setup('staff');
    const days = await services.attendance.myHistory({ from: '2026-11-28', to: '2026-12-08' });
    expect(days).toHaveLength(11);
    const by = new Map(days.map((d) => [d.date, d]));
    expect(by.get('2026-11-28')).toMatchObject({ status: 'WEEKLY_OFF', isWorkingDay: false });
    expect(by.get(FIXTURE_HOLIDAY_DATE)).toMatchObject({
      status: 'HOLIDAY',
      holiday: { name: 'Fixture Day' },
    });
    expect(by.get('2026-12-01')).toMatchObject({ status: 'ABSENT', recordId: expect.any(String) });
    expect(by.get('2026-12-02')).toMatchObject({ status: 'PRESENT', missingCheckout: true });
    expect(by.get('2026-12-03')?.lateMinutes).toBe(22);
    expect(by.get('2026-12-04')).toMatchObject({ status: 'PRESENT', workedMinutes: 555 });
    expect(by.get('2026-12-07')).toMatchObject({ status: null, isWorkingDay: true });
    expect(by.get('2026-12-08')).toMatchObject({ status: null });
  });

  it('rejects an inverted or oversized range', async () => {
    const { services } = await setup('staff');
    expect(
      await rejection(services.attendance.myHistory({ from: '2026-12-05', to: '2026-12-01' })),
    ).toMatchObject({ code: 'INVALID_DATE_RANGE' });
    expect(
      await rejection(services.attendance.myHistory({ from: '2025-01-01', to: '2026-12-01' })),
    ).toMatchObject({ kind: 'validation' });
  });

  it('summarizes the month up to today', async () => {
    const { services } = await setup('staff');
    const s = await services.attendance.monthSummary('2026-12');
    // Dec 1–7: Tue–Fri + Mon are working days; Sat–Sun weekly off; Dec 7 not marked yet.
    expect(s).toMatchObject({
      employeeId: staff,
      workingDays: 5,
      present: 3,
      absent: 1,
      weeklyOff: 2,
      late: 1,
      missingCheckouts: 1,
    });
    expect(s.attendanceRate).toBeCloseTo(3 / 5);
    expect(await rejection(services.attendance.monthSummary('2026-13'))).toMatchObject({
      kind: 'validation',
    });
  });

  it('employeeHistory: manager sees the team, staff sees no one else (not_found)', async () => {
    const asManager = await setup('manager');
    const days = await asManager.services.attendance.employeeHistory(rileyChen, {
      from: '2026-12-04',
      to: '2026-12-04',
    });
    expect(days[0]).toMatchObject({ status: 'PRESENT' });
    expect(
      await rejection(asManager.services.attendance.employeeMonthSummary(morganHale, '2026-12')),
    ).toMatchObject({ kind: 'not_found' });

    const asStaff = await setup('staff');
    expect(
      await rejection(asStaff.services.attendance.employeeMonthSummary(rileyChen, '2026-12')),
    ).toMatchObject({ kind: 'not_found' });

    const asAdmin = await setup('admin');
    expect(
      (await asAdmin.services.attendance.employeeMonthSummary(morganHale, '2026-12')).employeeId,
    ).toBe(morganHale);
  });
});

describe('attendance.team / organization', () => {
  it('manager sees only direct reports, with counts and status chips', async () => {
    const { services } = await setup('manager');
    const board = await services.attendance.team({ date: '2026-12-07' });
    expect(board.items.map((r) => r.employee.id).sort()).toEqual(
      [staff, rileyChen, taylorBrooks, FIXTURE_IDS.employees.caseyDiaz].sort(),
    );
    expect(board.counts).toMatchObject({ total: 4, present: 1, late: 1, notMarked: 3 });

    const late = await services.attendance.team({ date: '2026-12-07', status: 'LATE' });
    expect(late.items.map((r) => r.employee.id)).toEqual([taylorBrooks]);
    expect(late.counts.total).toBe(4);

    const notMarked = await services.attendance.team({ date: '2026-12-07', status: 'NOT_MARKED' });
    expect(notMarked.page.totalElements).toBe(3);

    const searched = await services.attendance.team({ date: '2026-12-07', q: 'jordan' });
    expect(searched.items.map((r) => r.employee.id)).toEqual([staff]);
  });

  it('past dates: missing record on a working day is ABSENT', async () => {
    const { services } = await setup('manager');
    const board = await services.attendance.team({
      date: '2026-12-04',
      sort: [{ field: 'workedMinutes', direction: 'desc' }],
    });
    expect(board.items[0]?.employee.id).toBe(staff);
    expect(board.counts).toMatchObject({ present: 2, absent: 2 });
  });

  it('staff cannot open team or organization; manager cannot open organization', async () => {
    const asStaff = await setup('staff');
    expect(await rejection(asStaff.services.attendance.team({ date: '2026-12-07' }))).toMatchObject(
      { kind: 'forbidden' },
    );
    const asManager = await setup('manager');
    expect(
      await rejection(asManager.services.attendance.organization({ date: '2026-12-07' })),
    ).toMatchObject({ kind: 'forbidden' });
  });

  it('admin sees everyone and can filter by department', async () => {
    const { services } = await setup('admin');
    const all = await services.attendance.organization({ date: '2026-12-07' });
    expect(all.counts.total).toBe(7);
    const finance = await services.attendance.organization({
      date: '2026-12-07',
      departmentId: FIXTURE_IDS.departments.finance,
    });
    expect(finance.items.map((r) => r.employee.id)).toEqual([morganHale]);
    expect(all.items.some((r) => r.employee.id === admin)).toBe(true);
    expect(await rejection(services.attendance.organization({ date: 'yesterday' }))).toMatchObject({
      kind: 'validation',
    });
  });

  it('the org board over the generated demo dataset (48 employees) stays fast', async () => {
    const dataset = generateDemoDataset({
      seed: 42,
      today: '2026-12-07',
      timeZone: 'Asia/Kolkata',
    });
    const { services } = await createTestMockAdapter({ seed: () => dataset });
    await services.auth.loginAsPersona('admin');
    const started = performance.now();
    const board = await services.attendance.organization({ date: '2026-12-07', size: 100 });
    for (let i = 0; i < 5; i += 1) {
      await services.attendance.organization({ date: '2026-12-07', status: 'LATE' });
    }
    expect(board.counts.total).toBeGreaterThan(40);
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe('manager persona sanity', () => {
  it('Sam’s own history includes today’s open record', async () => {
    const { services } = await setup('manager');
    const [day] = await services.attendance.myHistory({ from: '2026-12-07', to: '2026-12-07' });
    expect(day).toMatchObject({ status: 'PRESENT', checkOutAt: null, missingCheckout: false });
  });
});
