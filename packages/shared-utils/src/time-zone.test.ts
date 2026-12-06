import { describe, expect, it } from 'vitest';
import {
  addMinutes,
  instantToZonedDate,
  instantToZonedMinutes,
  instantToZonedTime,
  isLocalTime,
  isValidTimeZone,
  localTimeToMinutes,
  minutesBetween,
  startOfZonedDay,
  toIsoInstant,
  zoneOffsetMinutes,
  zonedDateTimeToInstant,
} from './time-zone';

const NY = 'America/New_York';
const KOLKATA = 'Asia/Kolkata';

describe('instantToZonedDate', () => {
  it.each([
    ['2026-03-08T04:59:00Z', NY, '2026-03-07'],
    ['2026-03-08T05:00:00Z', NY, '2026-03-08'],
    ['2026-11-01T03:59:00Z', NY, '2026-10-31'],
    ['2026-11-01T04:00:00Z', NY, '2026-11-01'],
    ['2026-12-04T18:29:00Z', KOLKATA, '2026-12-04'],
    ['2026-12-04T18:30:00Z', KOLKATA, '2026-12-05'],
    ['2026-12-31T23:59:59Z', 'UTC', '2026-12-31'],
  ])('%s in %s → %s', (instant, zone, expected) => {
    expect(instantToZonedDate(instant, zone)).toBe(expected);
  });

  it('accepts Date objects', () => {
    expect(instantToZonedDate(new Date('2026-12-04T20:00:00Z'), KOLKATA)).toBe('2026-12-05');
  });

  it('rejects invalid zones and instants', () => {
    expect(() => instantToZonedDate('2026-12-04T20:00:00Z', 'Mars/Base')).toThrow(/time zone/);
    expect(() => instantToZonedDate('not-a-date', 'UTC')).toThrow(/Invalid instant/);
  });
});

describe('instantToZonedTime / minutes / offset', () => {
  it('reads wall-clock time in the zone', () => {
    expect(instantToZonedTime('2026-12-05T04:00:00Z', KOLKATA)).toBe('09:30');
    expect(instantToZonedMinutes('2026-12-05T04:00:00Z', KOLKATA)).toBe(570);
    expect(instantToZonedTime('2026-07-01T13:30:00Z', NY)).toBe('09:30');
  });

  it('reports offsets across DST', () => {
    expect(zoneOffsetMinutes('2026-01-15T12:00:00Z', NY)).toBe(-300);
    expect(zoneOffsetMinutes('2026-07-15T12:00:00Z', NY)).toBe(-240);
    expect(zoneOffsetMinutes('2026-07-15T12:00:00Z', KOLKATA)).toBe(330);
  });
});

describe('zonedDateTimeToInstant', () => {
  it.each([
    ['2026-12-05', '09:30', KOLKATA, '2026-12-05T04:00:00.000Z'],
    ['2026-01-15', '09:30', NY, '2026-01-15T14:30:00.000Z'],
    ['2026-07-15', '09:30', NY, '2026-07-15T13:30:00.000Z'],
    // Day before and after spring-forward (2026-03-08) and fall-back (2026-11-01).
    ['2026-03-07', '09:00', NY, '2026-03-07T14:00:00.000Z'],
    ['2026-03-08', '09:00', NY, '2026-03-08T13:00:00.000Z'],
    ['2026-10-31', '09:00', NY, '2026-10-31T13:00:00.000Z'],
    ['2026-11-01', '09:00', NY, '2026-11-01T14:00:00.000Z'],
    ['2026-12-05', '00:00:30', 'UTC', '2026-12-05T00:00:30.000Z'],
  ])('%s %s %s → %s', (date, time, zone, expected) => {
    expect(zonedDateTimeToInstant(date, time, zone)).toBe(expected);
  });

  it('resolves a spring-forward gap time to the next valid wall-clock hour', () => {
    // 02:30 does not exist on 2026-03-08 in New York; it becomes 03:30 EDT.
    const instant = zonedDateTimeToInstant('2026-03-08', '02:30', NY);
    expect(instant).toBe('2026-03-08T07:30:00.000Z');
    expect(instantToZonedTime(instant, NY)).toBe('03:30');
  });

  it('resolves an ambiguous fall-back time to its first occurrence (EDT)', () => {
    expect(zonedDateTimeToInstant('2026-11-01', '01:30', NY)).toBe('2026-11-01T05:30:00.000Z');
  });

  it('local midnight is 23 or 25 hours apart around DST changes', () => {
    const spring = minutesBetween(
      startOfZonedDay('2026-03-08', NY),
      startOfZonedDay('2026-03-09', NY),
    );
    const fall = minutesBetween(
      startOfZonedDay('2026-11-01', NY),
      startOfZonedDay('2026-11-02', NY),
    );
    expect(spring).toBe(23 * 60);
    expect(fall).toBe(25 * 60);
  });

  it('rejects bad input', () => {
    expect(() => zonedDateTimeToInstant('2026-02-30', '09:00', NY)).toThrow();
    expect(() => zonedDateTimeToInstant('2026-02-03', '24:00', NY)).toThrow();
    expect(() => zonedDateTimeToInstant('2026-02-03', '09:00', 'Nowhere')).toThrow();
  });
});

describe('small helpers', () => {
  it('validates zones and local times', () => {
    expect(isValidTimeZone(KOLKATA)).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone('Not/AZone')).toBe(false);
    expect(isLocalTime('09:30')).toBe(true);
    expect(isLocalTime('23:59:59')).toBe(true);
    expect(isLocalTime('9:30')).toBe(false);
    expect(isLocalTime('24:00')).toBe(false);
  });

  it('does instant arithmetic', () => {
    expect(minutesBetween('2026-12-05T09:00:00Z', '2026-12-05T17:45:30Z')).toBe(525);
    expect(minutesBetween('2026-12-05T17:45:00Z', '2026-12-05T09:00:00Z')).toBe(-525);
    expect(addMinutes('2026-12-05T23:30:00Z', 45)).toBe('2026-12-06T00:15:00.000Z');
    expect(toIsoInstant('2026-12-05T09:00:00+05:30')).toBe('2026-12-05T03:30:00.000Z');
    expect(localTimeToMinutes('18:30')).toBe(1110);
    expect(() => localTimeToMinutes('6pm')).toThrow();
  });
});
