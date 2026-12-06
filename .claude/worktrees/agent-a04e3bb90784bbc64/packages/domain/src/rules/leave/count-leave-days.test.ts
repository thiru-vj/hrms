import { describe, expect, it } from 'vitest';
import type { Weekday } from '../../enums/attendance';
import type { LeaveSession } from '../../enums/leave';
import { countLeaveDays } from './count-leave-days';
import type { HolidayLike } from './count-leave-days';

const SAT_SUN: Weekday[] = [6, 7];
const FRI_SAT: Weekday[] = [5, 6];
// 2026-12-07 is a Monday; 2026-12-25 (Fri) is a holiday.
const XMAS: HolidayLike[] = [{ date: '2026-12-25', name: 'Christmas Day' }];

interface Row {
  name: string;
  start: string;
  startSession: LeaveSession;
  end: string;
  endSession: LeaveSession;
  weekend?: Weekday[];
  holidays?: HolidayLike[];
  countAll?: boolean;
  expected: number;
}

const rows: Row[] = [
  {
    name: 'single full day',
    start: '2026-12-07',
    startSession: 'FULL',
    end: '2026-12-07',
    endSession: 'FULL',
    expected: 1,
  },
  {
    name: 'morning half day',
    start: '2026-12-07',
    startSession: 'FIRST_HALF',
    end: '2026-12-07',
    endSession: 'FIRST_HALF',
    expected: 0.5,
  },
  {
    name: 'afternoon half day',
    start: '2026-12-07',
    startSession: 'SECOND_HALF',
    end: '2026-12-07',
    endSession: 'SECOND_HALF',
    expected: 0.5,
  },
  {
    name: 'Mon–Fri week',
    start: '2026-12-07',
    startSession: 'FULL',
    end: '2026-12-11',
    endSession: 'FULL',
    expected: 5,
  },
  {
    name: 'Mon–Mon skips the weekend',
    start: '2026-12-07',
    startSession: 'FULL',
    end: '2026-12-14',
    endSession: 'FULL',
    expected: 6,
  },
  {
    name: 'start afternoon, end morning',
    start: '2026-12-07',
    startSession: 'SECOND_HALF',
    end: '2026-12-09',
    endSession: 'FIRST_HALF',
    expected: 2,
  },
  {
    name: 'two days, half + half',
    start: '2026-12-07',
    startSession: 'SECOND_HALF',
    end: '2026-12-08',
    endSession: 'FIRST_HALF',
    expected: 1,
  },
  {
    name: 'holiday inside the range',
    start: '2026-12-21',
    startSession: 'FULL',
    end: '2026-12-25',
    endSession: 'FULL',
    holidays: XMAS,
    expected: 4,
  },
  {
    name: 'holiday counted by policy',
    start: '2026-12-21',
    startSession: 'FULL',
    end: '2026-12-25',
    endSession: 'FULL',
    holidays: XMAS,
    countAll: true,
    expected: 5,
  },
  {
    name: 'weekend counted by policy',
    start: '2026-12-11',
    startSession: 'FULL',
    end: '2026-12-14',
    endSession: 'FULL',
    countAll: true,
    expected: 4,
  },
  {
    name: 'only a weekend',
    start: '2026-12-12',
    startSession: 'FULL',
    end: '2026-12-13',
    endSession: 'FULL',
    expected: 0,
  },
  {
    name: 'half day on a weekend counts 0',
    start: '2026-12-12',
    startSession: 'FIRST_HALF',
    end: '2026-12-12',
    endSession: 'FIRST_HALF',
    expected: 0,
  },
  {
    name: 'half day ending on a holiday',
    start: '2026-12-24',
    startSession: 'FULL',
    end: '2026-12-25',
    endSession: 'FIRST_HALF',
    holidays: XMAS,
    expected: 1,
  },
  {
    name: 'Fri/Sat weekend config',
    start: '2026-12-10',
    startSession: 'FULL',
    end: '2026-12-13',
    endSession: 'FULL',
    weekend: FRI_SAT,
    expected: 2,
  },
  {
    name: 'no weekend configured',
    start: '2026-12-10',
    startSession: 'FULL',
    end: '2026-12-13',
    endSession: 'FULL',
    weekend: [],
    expected: 4,
  },
  {
    name: 'across the DST change (US, 2026-03-08)',
    start: '2026-03-06',
    startSession: 'FULL',
    end: '2026-03-09',
    endSession: 'FULL',
    expected: 2,
  },
  {
    name: 'across a year boundary',
    start: '2026-12-31',
    startSession: 'SECOND_HALF',
    end: '2027-01-01',
    endSession: 'FULL',
    expected: 1.5,
  },
];

describe('countLeaveDays', () => {
  it.each(rows)('$name → $expected', (row) => {
    const result = countLeaveDays({
      startDate: row.start,
      startSession: row.startSession,
      endDate: row.end,
      endSession: row.endSession,
      weekendDays: row.weekend ?? SAT_SUN,
      holidays: row.holidays ?? [],
      countHolidaysAndWeekends: row.countAll ?? false,
    });
    expect(result.days).toBe(row.expected);
    expect(result.breakdown.reduce((s, d) => s + d.counted, 0)).toBe(row.expected);
  });

  it('explains each date in the breakdown', () => {
    const { breakdown } = countLeaveDays({
      startDate: '2026-12-24',
      startSession: 'SECOND_HALF',
      endDate: '2026-12-27',
      endSession: 'FULL',
      weekendDays: SAT_SUN,
      holidays: XMAS,
      countHolidaysAndWeekends: false,
    });
    expect(breakdown).toEqual([
      { date: '2026-12-24', kind: 'WORKING', counted: 0.5, holidayName: null },
      { date: '2026-12-25', kind: 'HOLIDAY', counted: 0, holidayName: 'Christmas Day' },
      { date: '2026-12-26', kind: 'WEEKEND', counted: 0, holidayName: null },
      { date: '2026-12-27', kind: 'WEEKEND', counted: 0, holidayName: null },
    ]);
  });

  it('a holiday on a weekend is reported as a holiday', () => {
    const { breakdown } = countLeaveDays({
      startDate: '2026-12-26',
      startSession: 'FULL',
      endDate: '2026-12-26',
      endSession: 'FULL',
      weekendDays: SAT_SUN,
      holidays: [{ date: '2026-12-26', name: 'Boxing Day' }],
      countHolidaysAndWeekends: false,
    });
    expect(breakdown[0]?.kind).toBe('HOLIDAY');
  });

  it.each([
    ['end before start', '2026-12-08', 'FULL', '2026-12-07', 'FULL', 'INVALID_DATE_RANGE'],
    [
      'same day, mismatched sessions',
      '2026-12-07',
      'FIRST_HALF',
      '2026-12-07',
      'SECOND_HALF',
      'INVALID_LEAVE_SESSION',
    ],
    [
      'same day, inverted halves',
      '2026-12-07',
      'SECOND_HALF',
      '2026-12-07',
      'FIRST_HALF',
      'INVALID_LEAVE_SESSION',
    ],
    [
      'multi-day starting FIRST_HALF',
      '2026-12-07',
      'FIRST_HALF',
      '2026-12-08',
      'FULL',
      'INVALID_LEAVE_SESSION',
    ],
    [
      'multi-day ending SECOND_HALF',
      '2026-12-07',
      'FULL',
      '2026-12-08',
      'SECOND_HALF',
      'INVALID_LEAVE_SESSION',
    ],
  ] as const)('rejects %s', (_name, start, startSession, end, endSession, code) => {
    expect(() =>
      countLeaveDays({
        startDate: start,
        startSession,
        endDate: end,
        endSession,
        weekendDays: SAT_SUN,
        holidays: [],
        countHolidaysAndWeekends: false,
      }),
    ).toThrow(expect.objectContaining({ code }));
  });
});
