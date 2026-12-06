import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  compareIsoDates,
  diffDays,
  eachDay,
  epochDay,
  fromEpochDay,
  isDateWithin,
  isIsoDate,
  isIsoMonth,
  isWeekendDay,
  isoWeekday,
  monthOf,
  monthRange,
  parseIsoDate,
  toIsoDate,
  yearOf,
} from './date';

describe('ISO date parsing', () => {
  it.each([
    ['2026-12-05', true],
    ['2024-02-29', true],
    ['2025-02-29', false],
    ['2026-13-01', false],
    ['2026-1-01', false],
    ['20261205', false],
    ['', false],
  ])('isIsoDate(%s) = %s', (value, expected) => {
    expect(isIsoDate(value)).toBe(expected);
  });

  it('round-trips through parse/toIsoDate at UTC midnight', () => {
    const d = parseIsoDate('2026-03-08');
    expect(d.toISOString()).toBe('2026-03-08T00:00:00.000Z');
    expect(toIsoDate(d)).toBe('2026-03-08');
    expect(() => parseIsoDate('2026-02-31')).toThrow(/Invalid ISO date/);
  });

  it('reads the calendar day in a zone', () => {
    const instant = new Date('2026-12-04T19:00:00Z');
    expect(toIsoDate(instant)).toBe('2026-12-04');
    expect(toIsoDate(instant, 'Asia/Kolkata')).toBe('2026-12-05');
    expect(toIsoDate(instant, 'America/New_York')).toBe('2026-12-04');
    expect(() => toIsoDate(new Date('x'))).toThrow();
  });

  it('validates months', () => {
    expect(isIsoMonth('2026-12')).toBe(true);
    expect(isIsoMonth('2026-00')).toBe(false);
    expect(isIsoMonth('2026-1')).toBe(false);
  });
});

describe('date arithmetic', () => {
  it('epochDay round-trips', () => {
    expect(epochDay('1970-01-01')).toBe(0);
    expect(epochDay('1969-12-31')).toBe(-1);
    expect(fromEpochDay(epochDay('2026-12-05'))).toBe('2026-12-05');
  });

  it('adds and diffs days across month, year and DST boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(diffDays('2026-12-05', '2026-11-30')).toBe(5);
    expect(compareIsoDates('2026-01-01', '2026-01-02')).toBeLessThan(0);
    expect(isDateWithin('2026-01-02', '2026-01-01', '2026-01-03')).toBe(true);
    expect(isDateWithin('2026-01-04', '2026-01-01', '2026-01-03')).toBe(false);
  });

  it('eachDay is inclusive and empty for reversed ranges', () => {
    expect(eachDay('2026-02-27', '2026-03-02')).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
    expect(eachDay('2026-03-02', '2026-03-02')).toEqual(['2026-03-02']);
    expect(eachDay('2026-03-02', '2026-03-01')).toEqual([]);
  });

  it('weekday and weekend config', () => {
    expect(isoWeekday('2026-12-05')).toBe(6); // Saturday
    expect(isoWeekday('2026-12-06')).toBe(7); // Sunday
    expect(isoWeekday('2026-12-07')).toBe(1); // Monday
    expect(isWeekendDay('2026-12-05', [6, 7])).toBe(true);
    expect(isWeekendDay('2026-12-04', [6, 7])).toBe(false);
    // Friday/Saturday weekend (e.g. some Middle East orgs).
    expect(isWeekendDay('2026-12-04', [5, 6])).toBe(true);
    expect(isWeekendDay('2026-12-06', [5, 6])).toBe(false);
    expect(isWeekendDay('2026-12-06', [])).toBe(false);
  });

  it('months', () => {
    expect(monthOf('2026-12-05')).toBe('2026-12');
    expect(monthRange('2024-02')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(yearOf('2026-12-05')).toBe(2026);
    expect(() => monthRange('2026-13')).toThrow();
  });
});
