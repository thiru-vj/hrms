import { addDays, parseIsoDate } from '@hrms/shared-utils';
import { DomainError } from '../../errors';
import type { IsoDate } from '../../ids';

function assertStartMonth(startMonth: number): void {
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) {
    throw new DomainError('VALIDATION_ERROR', 'Leave year start month must be 1–12.', {
      field: 'leaveYearStartMonth',
    });
  }
}

/**
 * The leave year a date belongs to, labelled by the calendar year it starts in.
 * With an April start, 2027-02-10 belongs to leave year 2026.
 */
export function leaveYearOf(date: IsoDate, startMonth: number): number {
  assertStartMonth(startMonth);
  const d = parseIsoDate(date);
  const year = d.getUTCFullYear();
  return d.getUTCMonth() + 1 >= startMonth ? year : year - 1;
}

/** First and last date of a leave year. */
export function leaveYearRange(year: number, startMonth: number): { from: IsoDate; to: IsoDate } {
  assertStartMonth(startMonth);
  const from = `${String(year).padStart(4, '0')}-${String(startMonth).padStart(2, '0')}-01`;
  const nextStart = `${String(year + 1).padStart(4, '0')}-${String(startMonth).padStart(2, '0')}-01`;
  return { from, to: addDays(nextStart, -1) };
}
