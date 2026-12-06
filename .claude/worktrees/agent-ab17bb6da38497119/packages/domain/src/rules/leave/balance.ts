/**
 * Leave balance arithmetic (doc 04 §4). Pure: every operation returns the new balance and
 * the ledger entries to append. Signs: RESERVE +d, RELEASE −d, DEDUCT +d, RESTORE −d.
 *
 *   available = entitled + carriedForward + adjusted − used − pending
 */
import { LeaveTransactionType } from '../../enums/leave';
import { DomainError } from '../../errors';
import type { LeaveRequestId } from '../../ids';
import type { BalanceAmounts } from '../../models/leave';

export interface LedgerEntryDraft {
  type: LeaveTransactionType;
  amount: number;
  leaveRequestId: LeaveRequestId | null;
  note: string | null;
}

export interface BalanceChange<B extends BalanceAmounts> {
  balance: B;
  entries: LedgerEntryDraft[];
}

export interface BalanceOptions {
  /** Leave type tracks a balance. `false` (unpaid): never blocks, DEDUCT only. Default `true`. */
  requiresBalance?: boolean;
  /** Policy allows going below zero. Default `false`. */
  allowNegative?: boolean;
  leaveRequestId?: LeaveRequestId | null;
  note?: string | null;
}

/** `entitled + carriedForward + adjusted − used − pending`. */
export function available(balance: BalanceAmounts): number {
  return (
    balance.entitled + balance.carriedForward + balance.adjusted - balance.used - balance.pending
  );
}

/** A balance of all zeros (the starting point for ledger replay). */
export function emptyBalance(): BalanceAmounts {
  return { entitled: 0, carriedForward: 0, adjusted: 0, used: 0, pending: 0 };
}

function assertAmount(days: number, allowNegative = false): void {
  const ok = Number.isFinite(days) && (allowNegative ? days !== 0 : days > 0);
  if (!ok || Math.round(days * 2) !== days * 2) {
    throw new DomainError(
      'VALIDATION_ERROR',
      'Leave amounts must be non-zero multiples of half a day.',
      { details: { days } },
    );
  }
}

function update<B extends BalanceAmounts>(balance: B, patch: Partial<BalanceAmounts>): B {
  const next = { ...balance, ...patch };
  if ('available' in next) {
    return { ...next, available: available(next) };
  }
  return next;
}

function entry(type: LeaveTransactionType, amount: number, opts: BalanceOptions): LedgerEntryDraft {
  return { type, amount, leaveRequestId: opts.leaveRequestId ?? null, note: opts.note ?? null };
}

function insufficient(balance: BalanceAmounts, requested: number): DomainError {
  return new DomainError(
    'INSUFFICIENT_LEAVE_BALANCE',
    `Insufficient leave balance: ${available(balance)} available, ${requested} requested.`,
    { details: { available: available(balance), requested } },
  );
}

function inconsistent(what: string, have: number, days: number): DomainError {
  return new DomainError(
    'BALANCE_INCONSISTENT',
    `Cannot remove ${days} day(s) from ${what}: only ${have} recorded.`,
    { details: { [what]: have, requested: days } },
  );
}

/** Apply (PENDING): `pending += d`, ledger `RESERVE +d`. No-op for types without a balance. */
export function reserve<B extends BalanceAmounts>(
  balance: B,
  days: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(days);
  if (opts.requiresBalance === false) return { balance, entries: [] };
  if (available(balance) < days && !opts.allowNegative) throw insufficient(balance, days);
  return {
    balance: update(balance, { pending: balance.pending + days }),
    entries: [entry(LeaveTransactionType.RESERVE, days, opts)],
  };
}

/** Rejected / cancelled while pending: `pending −= d`, ledger `RELEASE −d`. */
export function release<B extends BalanceAmounts>(
  balance: B,
  days: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(days);
  if (opts.requiresBalance === false) return { balance, entries: [] };
  if (balance.pending < days) throw inconsistent('pending', balance.pending, days);
  return {
    balance: update(balance, { pending: balance.pending - days }),
    entries: [entry(LeaveTransactionType.RELEASE, -days, opts)],
  };
}

/**
 * Final approval: `pending −= d, used += d`, ledger `RELEASE −d` + `DEDUCT +d`.
 * Types without a balance: `used += d`, ledger `DEDUCT +d` only (never blocks).
 */
export function deduct<B extends BalanceAmounts>(
  balance: B,
  days: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(days);
  if (opts.requiresBalance === false) {
    return {
      balance: update(balance, { used: balance.used + days }),
      entries: [entry(LeaveTransactionType.DEDUCT, days, opts)],
    };
  }
  if (balance.pending < days) throw inconsistent('pending', balance.pending, days);
  return {
    balance: update(balance, { pending: balance.pending - days, used: balance.used + days }),
    entries: [
      entry(LeaveTransactionType.RELEASE, -days, opts),
      entry(LeaveTransactionType.DEDUCT, days, opts),
    ],
  };
}

/** Cancelled after approval: `used −= d`, ledger `RESTORE −d`. */
export function restore<B extends BalanceAmounts>(
  balance: B,
  days: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(days);
  if (balance.used < days) throw inconsistent('used', balance.used, days);
  return {
    balance: update(balance, { used: balance.used - days }),
    entries: [entry(LeaveTransactionType.RESTORE, -days, opts)],
  };
}

/**
 * Manual correction by an admin (`leave:balance:adjust`): `adjusted += delta`, ledger
 * `ADJUST ±delta`. A negative delta may not push `available` below zero unless allowed.
 */
export function adjust<B extends BalanceAmounts>(
  balance: B,
  delta: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(delta, true);
  const next = update(balance, { adjusted: balance.adjusted + delta });
  if (delta < 0 && available(next) < 0 && !opts.allowNegative) throw insufficient(balance, -delta);
  return { balance: next, entries: [entry(LeaveTransactionType.ADJUST, delta, opts)] };
}

/** Yearly / monthly entitlement: `entitled += d`, ledger `GRANT +d`. */
export function grant<B extends BalanceAmounts>(
  balance: B,
  days: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(days);
  return {
    balance: update(balance, { entitled: balance.entitled + days }),
    entries: [entry(LeaveTransactionType.GRANT, days, opts)],
  };
}

/** Carry-forward from the previous leave year: `carriedForward += d`, ledger `CARRY_FORWARD +d`. */
export function carryForward<B extends BalanceAmounts>(
  balance: B,
  days: number,
  opts: BalanceOptions = {},
): BalanceChange<B> {
  assertAmount(days);
  return {
    balance: update(balance, { carriedForward: balance.carriedForward + days }),
    entries: [entry(LeaveTransactionType.CARRY_FORWARD, days, opts)],
  };
}

/**
 * Re-sum a ledger into balance amounts (reconciliation, doc 04 §3).
 * `replayLedger(ledger)` must equal the stored balance's amounts.
 */
export function replayLedger(
  entries: readonly Pick<LedgerEntryDraft, 'type' | 'amount'>[],
): BalanceAmounts {
  const totals = emptyBalance();
  for (const { type, amount } of entries) {
    switch (type) {
      case LeaveTransactionType.GRANT:
        totals.entitled += amount;
        break;
      case LeaveTransactionType.CARRY_FORWARD:
        totals.carriedForward += amount;
        break;
      case LeaveTransactionType.ADJUST:
        totals.adjusted += amount;
        break;
      case LeaveTransactionType.RESERVE:
      case LeaveTransactionType.RELEASE:
        totals.pending += amount;
        break;
      case LeaveTransactionType.DEDUCT:
      case LeaveTransactionType.RESTORE:
        totals.used += amount;
        break;
    }
  }
  return totals;
}
