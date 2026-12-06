import { toDate } from '@hrms/shared-utils';
import { DomainError } from '../../errors';
import type { IsoInstant } from '../../ids';

/** The record for the current work date, if any. */
export interface CheckState {
  checkInAt: IsoInstant | null;
  checkOutAt: IsoInstant | null;
}

/** Throws `DUPLICATE_CHECK_IN` when the work date already has a check-in. */
export function validateCheckIn(existing: CheckState | null | undefined): void {
  if (existing?.checkInAt) {
    throw new DomainError('DUPLICATE_CHECK_IN', 'You have already checked in today.');
  }
}

/**
 * Throws `NOT_CHECKED_IN` without a check-in, `ALREADY_CHECKED_OUT` after a check-out, and
 * `VALIDATION_ERROR` when `now` is not after the check-in.
 */
export function validateCheckOut(existing: CheckState | null | undefined, now: IsoInstant): void {
  if (!existing?.checkInAt) {
    throw new DomainError('NOT_CHECKED_IN', 'You have not checked in today.');
  }
  if (existing.checkOutAt) {
    throw new DomainError('ALREADY_CHECKED_OUT', 'You have already checked out today.');
  }
  if (toDate(now).getTime() <= toDate(existing.checkInAt).getTime()) {
    throw new DomainError('VALIDATION_ERROR', 'Check-out must be after check-in.');
  }
}
