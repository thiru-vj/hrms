import { epochDay } from '@hrms/shared-utils';
import { describe, expect, it } from 'vitest';
import type { LeaveSession, LeaveStatus } from '../../enums/leave';
import {
  assertNoOverlap,
  findOverlappingLeave,
  isActiveLeaveStatus,
  isHalfDaySpan,
  overlaps,
  slotCount,
  toSlotRange,
} from './overlap';
import type { LeaveSpan } from './overlap';

const span = (
  startDate: string,
  startSession: LeaveSession,
  endDate: string,
  endSession: LeaveSession,
): LeaveSpan => ({ startDate, startSession, endDate, endSession });

const D = '2026-12-07';
const base = epochDay(D) * 2;

describe('toSlotRange (doc 04 §3)', () => {
  it.each([
    ['full day', span(D, 'FULL', D, 'FULL'), base, base + 2],
    ['morning', span(D, 'FIRST_HALF', D, 'FIRST_HALF'), base, base + 1],
    ['afternoon', span(D, 'SECOND_HALF', D, 'SECOND_HALF'), base + 1, base + 2],
    [
      'afternoon → next morning',
      span(D, 'SECOND_HALF', '2026-12-08', 'FIRST_HALF'),
      base + 1,
      base + 3,
    ],
  ])('%s', (_name, s, start, end) => {
    expect(toSlotRange(s)).toEqual({ start, end });
  });

  it('counts slots', () => {
    expect(slotCount(toSlotRange(span(D, 'FULL', '2026-12-09', 'FULL')))).toBe(6);
    expect(slotCount({ start: 5, end: 3 })).toBe(0);
  });
});

describe('overlaps', () => {
  it.each([
    [
      'morning vs afternoon, same date',
      span(D, 'FIRST_HALF', D, 'FIRST_HALF'),
      span(D, 'SECOND_HALF', D, 'SECOND_HALF'),
      false,
    ],
    [
      'morning vs full day',
      span(D, 'FIRST_HALF', D, 'FIRST_HALF'),
      span(D, 'FULL', D, 'FULL'),
      true,
    ],
    [
      'afternoon vs afternoon',
      span(D, 'SECOND_HALF', D, 'SECOND_HALF'),
      span(D, 'SECOND_HALF', D, 'SECOND_HALF'),
      true,
    ],
    [
      'ends morning vs starts afternoon same date',
      span('2026-12-06', 'FULL', D, 'FIRST_HALF'),
      span(D, 'SECOND_HALF', '2026-12-08', 'FULL'),
      false,
    ],
    [
      'ends full vs starts afternoon same date',
      span('2026-12-06', 'FULL', D, 'FULL'),
      span(D, 'SECOND_HALF', '2026-12-08', 'FULL'),
      true,
    ],
    [
      'adjacent days',
      span(D, 'FULL', D, 'FULL'),
      span('2026-12-08', 'FULL', '2026-12-08', 'FULL'),
      false,
    ],
    [
      'containing range',
      span('2026-12-01', 'FULL', '2026-12-31', 'FULL'),
      span(D, 'FIRST_HALF', D, 'FIRST_HALF'),
      true,
    ],
  ])('%s → %s', (_name, a, b, expected) => {
    expect(overlaps(toSlotRange(a), toSlotRange(b))).toBe(expected);
    expect(overlaps(toSlotRange(b), toSlotRange(a))).toBe(expected);
  });
});

describe('findOverlappingLeave / assertNoOverlap', () => {
  const existing: (LeaveSpan & { id: string; status: LeaveStatus })[] = [
    { id: 'cancelled', status: 'CANCELLED', ...span(D, 'FULL', D, 'FULL') },
    { id: 'rejected', status: 'REJECTED', ...span(D, 'FULL', D, 'FULL') },
    {
      id: 'pending-am',
      status: 'PENDING',
      ...span('2026-12-09', 'FIRST_HALF', '2026-12-09', 'FIRST_HALF'),
    },
    { id: 'approved', status: 'APPROVED', ...span('2026-12-14', 'FULL', '2026-12-15', 'FULL') },
  ];

  it('ignores cancelled and rejected requests', () => {
    expect(findOverlappingLeave(span(D, 'FULL', D, 'FULL'), existing)).toBeNull();
  });

  it('allows the other half of a half-day', () => {
    expect(
      findOverlappingLeave(
        span('2026-12-09', 'SECOND_HALF', '2026-12-09', 'SECOND_HALF'),
        existing,
      ),
    ).toBeNull();
  });

  it('finds pending and approved conflicts', () => {
    expect(
      findOverlappingLeave(span('2026-12-09', 'FULL', '2026-12-09', 'FULL'), existing)?.id,
    ).toBe('pending-am');
    expect(
      findOverlappingLeave(span('2026-12-15', 'FULL', '2026-12-16', 'FULL'), existing)?.id,
    ).toBe('approved');
  });

  it('can exclude the request being edited', () => {
    const s = span('2026-12-14', 'FULL', '2026-12-14', 'FULL');
    expect(findOverlappingLeave(s, existing, 'approved')).toBeNull();
    expect(() => {
      assertNoOverlap(s, existing);
    }).toThrow(expect.objectContaining({ code: 'LEAVE_OVERLAP' }));
    expect(() => {
      assertNoOverlap(s, existing, 'approved');
    }).not.toThrow();
  });

  it('helpers', () => {
    expect(isActiveLeaveStatus('PENDING')).toBe(true);
    expect(isActiveLeaveStatus('CANCELLED')).toBe(false);
    expect(isHalfDaySpan(span(D, 'FULL', D, 'FULL'))).toBe(false);
    expect(isHalfDaySpan(span(D, 'SECOND_HALF', '2026-12-08', 'FULL'))).toBe(true);
  });
});
