import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatDayCount,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRelative,
  formatTime,
} from './format';

/** ICU may use narrow no-break spaces in times; normalize for stable assertions. */
const norm = (s: string): string => s.replace(/\s/g, ' ');

describe('formatDate', () => {
  it('formats calendar dates without shifting the day', () => {
    expect(formatDate('2026-03-08', { locale: 'en-US' })).toBe('Mar 8, 2026');
    expect(formatDate('2026-03-08', { locale: 'en-GB', style: 'long' })).toBe('8 March 2026');
    expect(formatDate('2026-01-01', { locale: 'en-US', timeZone: 'Pacific/Honolulu' })).toBe(
      'Jan 1, 2026',
    );
  });

  it('formats instants in the requested zone', () => {
    const instant = '2026-12-04T19:00:00Z';
    expect(formatDate(instant, { timeZone: 'Asia/Kolkata', locale: 'en-US' })).toBe('Dec 5, 2026');
    expect(formatDate(instant, { timeZone: 'America/New_York', locale: 'en-US' })).toBe(
      'Dec 4, 2026',
    );
  });

  it('requires a zone for instants', () => {
    expect(() => formatDate('2026-12-04T19:00:00Z')).toThrow(/timeZone is required/);
    expect(() => formatDate('2026-12-04T19:00:00Z', { timeZone: 'Bad/Zone' })).toThrow();
  });
});

describe('formatTime / formatDateTime', () => {
  it('uses the zone, including DST offsets', () => {
    expect(formatTime('2026-12-05T04:00:00Z', { timeZone: 'Asia/Kolkata', locale: 'en-GB' })).toBe(
      '09:30',
    );
    expect(
      norm(formatTime('2026-07-01T13:30:00Z', { timeZone: 'America/New_York', locale: 'en-US' })),
    ).toBe('9:30 AM');
    expect(
      norm(formatTime('2026-01-01T14:30:00Z', { timeZone: 'America/New_York', locale: 'en-US' })),
    ).toBe('9:30 AM');
    expect(
      formatTime('2026-07-01T13:30:00Z', {
        timeZone: 'America/New_York',
        locale: 'en-US',
        hour12: false,
      }),
    ).toBe('09:30');
  });

  it('formats date + time', () => {
    expect(
      norm(
        formatDateTime('2026-12-05T04:00:00Z', {
          timeZone: 'Asia/Kolkata',
          locale: 'en-GB',
          hour12: false,
        }),
      ),
    ).toBe('5 Dec 2026, 09:30');
    expect(
      norm(formatDateTime('2026-12-05T04:00:00Z', { timeZone: 'UTC', locale: 'en-US' })),
    ).toContain('4:00 AM');
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0m'],
    [45, '45m'],
    [60, '1h'],
    [465, '7h 45m'],
    [-90, '-1h 30m'],
    [59.9, '59m'],
    [Number.NaN, '—'],
  ])('%s → %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe('formatRelative', () => {
  const now = '2026-12-05T12:00:00Z';
  it.each([
    ['2026-12-05T11:59:30Z', 'now'],
    ['2026-12-05T11:55:00Z', '5 minutes ago'],
    ['2026-12-05T14:00:00Z', 'in 2 hours'],
    ['2026-12-04T12:00:00Z', 'yesterday'],
    ['2026-12-08T12:00:00Z', 'in 3 days'],
    ['2026-10-05T12:00:00Z', '2 months ago'],
    ['2024-12-05T12:00:00Z', '2 years ago'],
  ])('%s → %s', (instant, expected) => {
    expect(formatRelative(instant, { now, locale: 'en-US' })).toBe(expected);
  });
});

describe('numbers', () => {
  it('formats numbers, percentages and day counts', () => {
    expect(formatNumber(1234.567, { locale: 'en-US' })).toBe('1,234.57');
    expect(formatNumber(1234.5, { locale: 'en-IN', minimumFractionDigits: 2 })).toBe('1,234.50');
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatPercent(0.425)).toBe('42.5%');
    expect(formatPercent(1)).toBe('100%');
    expect(formatPercent(Number.NaN)).toBe('—');
    expect(formatDayCount(1)).toBe('1 day');
    expect(formatDayCount(0.5)).toBe('0.5 days');
    expect(formatDayCount(2.5)).toBe('2.5 days');
  });
});
