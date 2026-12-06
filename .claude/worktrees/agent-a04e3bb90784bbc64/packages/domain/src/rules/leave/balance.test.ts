import { describe, expect, it } from 'vitest';
import type { LeaveRequestId } from '../../ids';
import type { BalanceAmounts } from '../../models/leave';
import {
  adjust,
  available,
  carryForward,
  deduct,
  emptyBalance,
  grant,
  release,
  replayLedger,
  reserve,
  restore,
} from './balance';
import type { LedgerEntryDraft } from './balance';

const REQ = 'req-1' as LeaveRequestId;
const start: BalanceAmounts = { entitled: 12, carriedForward: 2, adjusted: 0, used: 3, pending: 1 };

describe('available', () => {
  it('= entitled + carriedForward + adjusted − used − pending', () => {
    expect(available(start)).toBe(10);
    expect(available(emptyBalance())).toBe(0);
  });
});

describe('balance transitions', () => {
  it.each([
    [
      'reserve',
      () => reserve(start, 2, { leaveRequestId: REQ }),
      { pending: 3 },
      [['RESERVE', 2]],
      8,
    ],
    ['release', () => release(start, 1), { pending: 0 }, [['RELEASE', -1]], 11],
    [
      'deduct',
      () => deduct(start, 1),
      { pending: 0, used: 4 },
      [
        ['RELEASE', -1],
        ['DEDUCT', 1],
      ],
      10,
    ],
    [
      'deduct unpaid',
      () => deduct(start, 2, { requiresBalance: false }),
      { used: 5 },
      [['DEDUCT', 2]],
      8,
    ],
    ['restore', () => restore(start, 1.5), { used: 1.5 }, [['RESTORE', -1.5]], 11.5],
    [
      'adjust +',
      () => adjust(start, 1.5, { note: 'bonus' }),
      { adjusted: 1.5 },
      [['ADJUST', 1.5]],
      11.5,
    ],
    ['adjust −', () => adjust(start, -2), { adjusted: -2 }, [['ADJUST', -2]], 8],
    ['grant', () => grant(start, 1), { entitled: 13 }, [['GRANT', 1]], 11],
    [
      'carry forward',
      () => carryForward(start, 3),
      { carriedForward: 5 },
      [['CARRY_FORWARD', 3]],
      13,
    ],
  ] as const)('%s', (_name, run, patch, entries, after) => {
    const { balance, entries: ledger } = run();
    expect(balance).toEqual({ ...start, ...patch });
    expect(ledger.map((e) => [e.type, e.amount])).toEqual(entries);
    expect(available(balance)).toBe(after);
    expect(start.pending).toBe(1); // input untouched
  });

  it('records the request id and note on entries', () => {
    expect(reserve(start, 1, { leaveRequestId: REQ, note: 'n' }).entries[0]).toEqual({
      type: 'RESERVE',
      amount: 1,
      leaveRequestId: REQ,
      note: 'n',
    });
  });

  it('keeps a derived `available` field in sync and preserves extra fields', () => {
    const withAvailable = { ...start, id: 'b1', available: available(start) };
    const { balance } = reserve(withAvailable, 2);
    expect(balance.id).toBe('b1');
    expect(balance.available).toBe(8);
  });

  it('reserve throws INSUFFICIENT_LEAVE_BALANCE unless negative is allowed', () => {
    expect(() => reserve(start, 10.5)).toThrow(
      expect.objectContaining({
        code: 'INSUFFICIENT_LEAVE_BALANCE',
        details: { available: 10, requested: 10.5 },
      }),
    );
    expect(reserve(start, 10.5, { allowNegative: true }).balance.pending).toBe(11.5);
    expect(reserve(start, 10).balance.pending).toBe(11);
  });

  it('types without a balance never block and never reserve', () => {
    const zero = emptyBalance();
    expect(reserve(zero, 30, { requiresBalance: false })).toEqual({ balance: zero, entries: [] });
    expect(release(zero, 30, { requiresBalance: false })).toEqual({ balance: zero, entries: [] });
  });

  it('adjust below zero throws unless allowed', () => {
    expect(() => adjust(start, -11)).toThrow(
      expect.objectContaining({ code: 'INSUFFICIENT_LEAVE_BALANCE' }),
    );
    expect(adjust(start, -11, { allowNegative: true }).balance.adjusted).toBe(-11);
  });

  it.each([
    ['release more than pending', () => release(start, 2)],
    ['deduct more than pending', () => deduct(start, 2)],
    ['restore more than used', () => restore(start, 4)],
  ])('%s → BALANCE_INCONSISTENT', (_name, run) => {
    expect(run).toThrow(expect.objectContaining({ code: 'BALANCE_INCONSISTENT' }));
  });

  it.each([0, -1, 0.3, Number.NaN, Number.POSITIVE_INFINITY])('rejects amount %s', (days) => {
    expect(() => reserve(start, days)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    );
  });

  it('rejects a zero adjustment', () => {
    expect(() => adjust(start, 0)).toThrow(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
  });
});

describe('ledger replay reconciles every flow (B20 "done when")', () => {
  function run(
    steps: ((b: BalanceAmounts) => { balance: BalanceAmounts; entries: LedgerEntryDraft[] })[],
  ) {
    let balance = emptyBalance();
    const ledger: LedgerEntryDraft[] = [];
    for (const step of steps) {
      const change = step(balance);
      balance = change.balance;
      ledger.push(...change.entries);
    }
    return { balance, ledger };
  }

  it.each([
    [
      'apply → cancel pending',
      [
        (b: BalanceAmounts) => grant(b, 12),
        (b: BalanceAmounts) => reserve(b, 2),
        (b: BalanceAmounts) => release(b, 2),
      ],
      12,
    ],
    [
      'apply → approve',
      [
        (b: BalanceAmounts) => grant(b, 12),
        (b: BalanceAmounts) => reserve(b, 2),
        (b: BalanceAmounts) => deduct(b, 2),
      ],
      10,
    ],
    [
      'apply → approve → cancel approved',
      [
        (b: BalanceAmounts) => grant(b, 12),
        (b: BalanceAmounts) => reserve(b, 2.5),
        (b: BalanceAmounts) => deduct(b, 2.5),
        (b: BalanceAmounts) => restore(b, 2.5),
      ],
      12,
    ],
    [
      'apply → reject + adjust',
      [
        (b: BalanceAmounts) => grant(b, 12),
        (b: BalanceAmounts) => carryForward(b, 3),
        (b: BalanceAmounts) => reserve(b, 1),
        (b: BalanceAmounts) => release(b, 1),
        (b: BalanceAmounts) => adjust(b, -0.5),
      ],
      14.5,
    ],
    [
      'unpaid approve',
      [
        (b: BalanceAmounts) => reserve(b, 3, { requiresBalance: false }),
        (b: BalanceAmounts) => deduct(b, 3, { requiresBalance: false }),
      ],
      -3,
    ],
  ])('%s', (_name, steps, expectedAvailable) => {
    const { balance, ledger } = run(steps);
    expect(replayLedger(ledger)).toEqual(balance);
    expect(available(balance)).toBe(expectedAvailable);
  });
});
