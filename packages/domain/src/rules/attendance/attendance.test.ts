import { describe, expect, it } from 'vitest';
import { validateCheckIn, validateCheckOut } from './check-in-out';
import { evaluateDay, isWorkingDay, scheduleWindow } from './evaluate-day';
import type { EvaluateDayContext, ScheduleRule } from './evaluate-day';
import { workDateFor } from './work-date';

const KOL = 'Asia/Kolkata';
const NY = 'America/New_York';
const GENERAL: ScheduleRule = {
  startTime: '09:30',
  endTime: '18:30',
  graceMinutes: 10,
  workingDays: [1, 2, 3, 4, 5],
};
const NIGHT: ScheduleRule = {
  startTime: '22:00',
  endTime: '06:00',
  graceMinutes: 0,
  workingDays: [1, 2, 3, 4, 5],
};
const LATE_NIGHT = '2026-12-08T00:00:00.000Z'; // well after the day ended in Kolkata

describe('workDateFor', () => {
  it.each([
    ['2026-12-04T18:45:00Z', KOL, '2026-12-05'], // 00:15 IST — just after midnight
    ['2026-12-04T18:15:00Z', KOL, '2026-12-04'], // 23:45 IST
    ['2026-03-08T04:30:00Z', NY, '2026-03-07'], // 23:30 EST, the night of spring-forward
    ['2026-11-01T05:30:00Z', NY, '2026-11-01'], // 01:30 EDT (first occurrence)
    ['2026-11-01T06:30:00Z', NY, '2026-11-01'], // 01:30 EST (second occurrence)
  ])('%s in %s → %s', (instant, zone, date) => {
    expect(workDateFor(instant, zone)).toBe(date);
  });
});

describe('scheduleWindow', () => {
  it('regular day in Kolkata', () => {
    expect(scheduleWindow('2026-12-07', GENERAL, KOL)).toEqual({
      start: '2026-12-07T04:00:00.000Z',
      end: '2026-12-07T13:00:00.000Z',
      scheduledMinutes: 540,
    });
  });

  it('night shift crosses midnight', () => {
    expect(scheduleWindow('2026-12-07', NIGHT, KOL)).toMatchObject({
      start: '2026-12-07T16:30:00.000Z',
      end: '2026-12-08T00:30:00.000Z',
      scheduledMinutes: 480,
    });
  });

  it.each([
    ['spring-forward night is one hour shorter', '2026-03-07', 420],
    ['fall-back night is one hour longer', '2026-10-31', 540],
  ])('%s', (_name, date, minutes) => {
    expect(scheduleWindow(date, NIGHT, NY).scheduledMinutes).toBe(minutes);
  });
});

describe('isWorkingDay', () => {
  it.each([
    ['Mon, schedule Mon–Fri', '2026-12-07', GENERAL, [6, 7], true],
    ['Sat, org weekend', '2026-12-05', GENERAL, [6, 7], false],
    ['Fri, Fri/Sat org weekend', '2026-12-04', GENERAL, [5, 6], false],
    ['Sun, schedule excludes it, no org weekend', '2026-12-06', GENERAL, [], false],
    ['Sun, no schedule, no org weekend', '2026-12-06', null, [], true],
  ] as const)('%s → %s', (_name, date, schedule, weekend, expected) => {
    expect(isWorkingDay(date, schedule, weekend)).toBe(expected);
  });
});

describe('evaluateDay', () => {
  const ctx: EvaluateDayContext = { now: LATE_NIGHT, weekendDays: [6, 7] };
  const day = '2026-12-07'; // Monday; 09:30 IST = 04:00Z, 18:30 IST = 13:00Z

  it.each([
    [
      'on time, full day',
      '04:05',
      '13:00',
      {
        workedMinutes: 535,
        lateMinutes: 0,
        earlyDepartureMinutes: 0,
        missingCheckout: false,
        status: 'PRESENT',
      },
    ],
    ['exactly at grace end', '04:10', '13:00', { lateMinutes: 0 }],
    ['one minute past grace', '04:11', '13:00', { lateMinutes: 11, status: 'PRESENT' }],
    ['early departure', '04:00', '12:15', { earlyDepartureMinutes: 45, workedMinutes: 495 }],
    [
      'short day → HALF_DAY',
      '04:00',
      '07:00',
      { workedMinutes: 180, earlyDepartureMinutes: 360, status: 'HALF_DAY' },
    ],
    [
      'overtime',
      '03:30',
      '15:00',
      { workedMinutes: 690, lateMinutes: 0, earlyDepartureMinutes: 0 },
    ],
  ])('%s', (_name, inAt, outAt, expected) => {
    const result = evaluateDay(
      { workDate: day, checkInAt: `${day}T${inAt}:00.000Z`, checkOutAt: `${day}T${outAt}:00.000Z` },
      GENERAL,
      KOL,
      ctx,
    );
    expect(result).toMatchObject(expected);
  });

  it('missing check-out is only final after the day is over', () => {
    const record = { workDate: day, checkInAt: '2026-12-07T04:00:00.000Z', checkOutAt: null };
    const during = evaluateDay(record, GENERAL, KOL, { ...ctx, now: '2026-12-07T10:00:00.000Z' });
    expect(during).toMatchObject({ missingCheckout: false, workedMinutes: 0, status: 'PRESENT' });
    const atMidnight = evaluateDay(record, GENERAL, KOL, {
      ...ctx,
      now: '2026-12-07T18:30:00.000Z',
    });
    expect(atMidnight.missingCheckout).toBe(true);
  });

  it('night shift: check-out after midnight counts toward the start date', () => {
    const record = {
      workDate: day,
      checkInAt: '2026-12-07T16:45:00.000Z', // 22:15 IST
      checkOutAt: '2026-12-08T00:30:00.000Z', // 06:00 IST next day
    };
    expect(evaluateDay(record, NIGHT, KOL, ctx)).toMatchObject({
      workedMinutes: 465,
      lateMinutes: 15,
      earlyDepartureMinutes: 0,
      status: 'PRESENT',
    });
    // Open night shift is not "missing" before the shift end passes midnight.
    const open = { ...record, checkOutAt: null };
    expect(
      evaluateDay(open, NIGHT, KOL, { ...ctx, now: '2026-12-07T23:00:00.000Z' }).missingCheckout,
    ).toBe(false);
    expect(
      evaluateDay(open, NIGHT, KOL, { ...ctx, now: '2026-12-08T00:30:00.000Z' }).missingCheckout,
    ).toBe(true);
  });

  it('DST: lateness is measured against the local start on the change day', () => {
    // 2026-03-09 (Mon) after spring-forward: 09:30 EDT = 13:30Z.
    const result = evaluateDay(
      {
        workDate: '2026-03-09',
        checkInAt: '2026-03-09T13:45:00.000Z',
        checkOutAt: '2026-03-09T22:30:00.000Z',
      },
      GENERAL,
      NY,
      { now: '2026-03-10T12:00:00.000Z', weekendDays: [6, 7] },
    );
    expect(result).toMatchObject({ lateMinutes: 15, workedMinutes: 525, earlyDepartureMinutes: 0 });
  });

  it.each([
    ['full-day leave', { leavePortion: 1 }, 'ON_LEAVE'],
    ['holiday', { isHoliday: true }, 'HOLIDAY'],
    ['working day', {}, 'ABSENT'],
    ['half-day leave without check-in', { leavePortion: 0.5 }, 'ABSENT'],
  ] as const)('no check-in: %s → %s', (_name, extra, status) => {
    expect(
      evaluateDay({ workDate: day, checkInAt: null, checkOutAt: null }, GENERAL, KOL, {
        ...ctx,
        ...extra,
      }).status,
    ).toBe(status);
  });

  it('no check-in on a weekend → WEEKLY_OFF', () => {
    expect(
      evaluateDay({ workDate: '2026-12-05', checkInAt: null, checkOutAt: null }, GENERAL, KOL, ctx)
        .status,
    ).toBe('WEEKLY_OFF');
  });

  it('half-day leave with a check-in → HALF_DAY', () => {
    const r = evaluateDay(
      {
        workDate: day,
        checkInAt: '2026-12-07T08:30:00.000Z',
        checkOutAt: '2026-12-07T13:00:00.000Z',
      },
      GENERAL,
      KOL,
      { ...ctx, leavePortion: 0.5 },
    );
    expect(r.status).toBe('HALF_DAY');
  });

  it('working on a weekend or holiday: present, never late or early', () => {
    const weekendWork = evaluateDay(
      {
        workDate: '2026-12-05',
        checkInAt: '2026-12-05T06:00:00.000Z',
        checkOutAt: '2026-12-05T08:00:00.000Z',
      },
      GENERAL,
      KOL,
      ctx,
    );
    expect(weekendWork).toMatchObject({
      status: 'PRESENT',
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      workedMinutes: 120,
    });
    const holidayWork = evaluateDay(
      {
        workDate: day,
        checkInAt: '2026-12-07T06:00:00.000Z',
        checkOutAt: '2026-12-07T07:00:00.000Z',
      },
      GENERAL,
      KOL,
      { ...ctx, isHoliday: true },
    );
    expect(holidayWork).toMatchObject({ status: 'PRESENT', lateMinutes: 0 });
  });

  it('without a schedule: worked time only; custom half-day threshold', () => {
    const r = evaluateDay(
      {
        workDate: day,
        checkInAt: '2026-12-07T04:00:00.000Z',
        checkOutAt: '2026-12-07T07:00:00.000Z',
      },
      null,
      KOL,
      { ...ctx, halfDayThresholdMinutes: 240 },
    );
    expect(r).toMatchObject({ workedMinutes: 180, lateMinutes: 0, status: 'HALF_DAY' });
    const open = evaluateDay(
      { workDate: day, checkInAt: '2026-12-07T04:00:00.000Z', checkOutAt: null },
      null,
      KOL,
      ctx,
    );
    expect(open.missingCheckout).toBe(true);
  });
});

describe('validateCheckIn / validateCheckOut', () => {
  const NOW = '2026-12-07T12:00:00.000Z';
  it('check-in', () => {
    expect(() => {
      validateCheckIn(null);
    }).not.toThrow();
    expect(() => {
      validateCheckIn({ checkInAt: null, checkOutAt: null });
    }).not.toThrow();
    expect(() => {
      validateCheckIn({ checkInAt: '2026-12-07T04:00:00.000Z', checkOutAt: null });
    }).toThrow(expect.objectContaining({ code: 'DUPLICATE_CHECK_IN' }));
  });

  it.each([
    ['no record', null, 'NOT_CHECKED_IN'],
    ['record without check-in', { checkInAt: null, checkOutAt: null }, 'NOT_CHECKED_IN'],
    [
      'already out',
      { checkInAt: '2026-12-07T04:00:00.000Z', checkOutAt: '2026-12-07T11:00:00.000Z' },
      'ALREADY_CHECKED_OUT',
    ],
    [
      'out before in',
      { checkInAt: '2026-12-07T13:00:00.000Z', checkOutAt: null },
      'VALIDATION_ERROR',
    ],
  ])('check-out: %s → %s', (_name, state, code) => {
    expect(() => {
      validateCheckOut(state, NOW);
    }).toThrow(expect.objectContaining({ code }));
  });

  it('check-out happy path', () => {
    expect(() => {
      validateCheckOut({ checkInAt: '2026-12-07T04:00:00.000Z', checkOutAt: null }, NOW);
    }).not.toThrow();
  });
});
