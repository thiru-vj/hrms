import { epochDay } from '@hrms/shared-utils';
import { ACTIVE_LEAVE_STATUSES, LeaveSession } from '../../enums/leave';
import type { LeaveStatus } from '../../enums/leave';
import { DomainError } from '../../errors';
import type { IsoDate } from '../../ids';

/** The date + session span of a leave request. */
export interface LeaveSpan {
  startDate: IsoDate;
  startSession: LeaveSession;
  endDate: IsoDate;
  endSession: LeaveSession;
}

/**
 * Half-open range of half-day slots: `[start, end)`. Slot `2·epochDay` is the morning of a
 * date and `2·epochDay + 1` its afternoon (doc 04 §3).
 */
export interface SlotRange {
  start: number;
  end: number;
}

/**
 * Doc 04 §3: `[epochDay(start)·2 + (startSession = SECOND_HALF ? 1 : 0),
 *              epochDay(end)·2 + (endSession = FIRST_HALF ? 1 : 2))`.
 * A morning half-day and an afternoon half-day on the same date therefore do not overlap.
 */
export function toSlotRange(span: LeaveSpan): SlotRange {
  return {
    start: epochDay(span.startDate) * 2 + (span.startSession === LeaveSession.SECOND_HALF ? 1 : 0),
    end: epochDay(span.endDate) * 2 + (span.endSession === LeaveSession.FIRST_HALF ? 1 : 2),
  };
}

/** Half-open interval intersection. Touching ranges do not overlap. */
export function overlaps(a: SlotRange, b: SlotRange): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Number of half-day slots in a range (0 for empty or inverted ranges). */
export function slotCount(range: SlotRange): number {
  return Math.max(0, range.end - range.start);
}

/**
 * Validate the date + session combination of a leave span.
 * - `endDate` must not be before `startDate` → `INVALID_DATE_RANGE`
 * - same day: `startSession` must equal `endSession` (FULL, FIRST_HALF or SECOND_HALF)
 * - several days: the first day is FULL or SECOND_HALF, the last day FULL or FIRST_HALF
 *   → otherwise `INVALID_LEAVE_SESSION`
 */
export function assertValidLeaveSpan(span: LeaveSpan): void {
  const days = epochDay(span.endDate) - epochDay(span.startDate);
  if (days < 0) {
    throw new DomainError('INVALID_DATE_RANGE', 'End date must be on or after start date.', {
      field: 'endDate',
    });
  }
  if (days === 0) {
    if (span.startSession !== span.endSession) {
      throw new DomainError(
        'INVALID_LEAVE_SESSION',
        'A single-day leave uses the same session for start and end.',
        { field: 'endSession' },
      );
    }
    return;
  }
  if (span.startSession === LeaveSession.FIRST_HALF) {
    throw new DomainError(
      'INVALID_LEAVE_SESSION',
      'A multi-day leave can start with a full day or the second half only.',
      { field: 'startSession' },
    );
  }
  if (span.endSession === LeaveSession.SECOND_HALF) {
    throw new DomainError(
      'INVALID_LEAVE_SESSION',
      'A multi-day leave can end with a full day or the first half only.',
      { field: 'endSession' },
    );
  }
}

/** `true` when the span uses a half-day session at either end. */
export function isHalfDaySpan(span: LeaveSpan): boolean {
  return span.startSession !== LeaveSession.FULL || span.endSession !== LeaveSession.FULL;
}

export function isActiveLeaveStatus(status: LeaveStatus): boolean {
  return ACTIVE_LEAVE_STATUSES.includes(status);
}

/**
 * First active (PENDING / APPROVED) leave in `existing` overlapping `candidate`, or `null`.
 * Pass `excludeId` to ignore the request being edited.
 */
export function findOverlappingLeave<T extends LeaveSpan & { id: string; status: LeaveStatus }>(
  candidate: LeaveSpan,
  existing: readonly T[],
  excludeId?: string,
): T | null {
  const range = toSlotRange(candidate);
  return (
    existing.find(
      (leave) =>
        leave.id !== excludeId &&
        isActiveLeaveStatus(leave.status) &&
        overlaps(range, toSlotRange(leave)),
    ) ?? null
  );
}

/** Throws `LEAVE_OVERLAP` when {@link findOverlappingLeave} finds a conflict. */
export function assertNoOverlap(
  candidate: LeaveSpan,
  existing: readonly (LeaveSpan & { id: string; status: LeaveStatus })[],
  excludeId?: string,
): void {
  const conflict = findOverlappingLeave(candidate, existing, excludeId);
  if (conflict) {
    throw new DomainError(
      'LEAVE_OVERLAP',
      'This leave overlaps another pending or approved leave.',
      {
        details: { conflictingRequestId: conflict.id },
      },
    );
  }
}
