import { describe, expect, it } from 'vitest';
import { InvariantError, assertNever, invariant } from './assert';
import { sleep } from './async';
import type { AbortSignalLike } from './async';
import { escapeCsvField, toCsv } from './csv';
import { createRng } from './random';

describe('invariant / assertNever', () => {
  it('passes and narrows on truthy conditions', () => {
    const value: string | null = 'x';
    invariant(value, 'value required');
    expect(value.length).toBe(1);
  });

  it('throws InvariantError with eager or lazy messages', () => {
    expect(() => {
      invariant(false, 'boom');
    }).toThrow(InvariantError);
    expect(() => {
      invariant(0, () => 'lazy boom');
    }).toThrow('lazy boom');
  });

  it('assertNever throws', () => {
    expect(() => assertNever('x' as never)).toThrow('Unexpected value: "x"');
    expect(() => assertNever('x' as never, 'custom')).toThrow('custom');
  });
});

describe('sleep', () => {
  it('resolves after the delay', async () => {
    await expect(sleep(1)).resolves.toBeUndefined();
  });

  it('rejects when aborted before or during the wait', async () => {
    const before = fakeSignal();
    before.abort(new Error('stop'));
    await expect(sleep(10, before)).rejects.toThrow('stop');

    const during = fakeSignal();
    const pending = sleep(1000, during);
    during.abort('not an error');
    await expect(pending).rejects.toThrow('Aborted');
  });

  /** AbortController is a DOM/Node global, not part of the neutral ES2023 lib. */
  function fakeSignal(): AbortSignalLike & { abort(reason: unknown): void } {
    const listeners = new Set<() => void>();
    const signal = {
      aborted: false,
      reason: undefined as unknown,
      addEventListener: (_type: 'abort', listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: 'abort', listener: () => void) => listeners.delete(listener),
      abort(reason: unknown) {
        signal.aborted = true;
        signal.reason = reason;
        listeners.forEach((l) => {
          l();
        });
      },
    };
    return signal;
  }
});

describe('toCsv (RFC 4180)', () => {
  interface Row {
    name: string;
    days: number;
    note: string | null;
    paid: boolean;
  }
  const rows: Row[] = [
    { name: 'Lee, Jordan', days: 1.5, note: 'said "hi"', paid: true },
    { name: 'Sam', days: 2, note: null, paid: false },
    { name: 'Multi\nline', days: Number.NaN, note: ' padded ', paid: true },
  ];

  it('escapes commas, quotes, line breaks and edge whitespace', () => {
    const csv = toCsv(rows, [
      { header: 'Name', value: 'name' },
      { header: 'Days', value: 'days' },
      { header: 'Note', value: (r) => r.note },
      { header: 'Paid?', value: 'paid' },
    ]);
    expect(csv).toBe(
      [
        'Name,Days,Note,Paid?',
        '"Lee, Jordan",1.5,"said ""hi""",true',
        'Sam,2,,false',
        '"Multi\nline",," padded ",true',
      ].join('\r\n'),
    );
  });

  it('supports LF, BOM and formula escaping', () => {
    const csv = toCsv(
      [{ v: '=SUM(A1)' }, { v: '-5' }, { v: 'ok' }],
      [{ header: 'V', value: 'v' }],
      { lineEnding: '\n', bom: true, escapeFormulas: true },
    );
    expect(csv).toBe(String.fromCharCode(0xfeff) + "V\n'=SUM(A1)\n'-5\nok");
  });

  it('header-only output for no rows', () => {
    expect(toCsv([], [{ header: 'A,B', value: () => 1 }])).toBe('"A,B"');
    expect(escapeCsvField('plain')).toBe('plain');
  });
});

describe('createRng (mulberry32)', () => {
  it('is deterministic per seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(createRng(43).next()).not.toBe(seqA[0]);
    expect(a.seed).toBe(42);
  });

  it('produces values in range', () => {
    const rng = createRng(7);
    for (let i = 0; i < 500; i += 1) {
      const n = rng.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      const k = rng.int(-2, 3);
      expect(k).toBeGreaterThanOrEqual(-2);
      expect(k).toBeLessThanOrEqual(3);
      const f = rng.float(1, 2);
      expect(f).toBeGreaterThanOrEqual(1);
      expect(f).toBeLessThan(2);
    }
  });

  it('pick, chance, shuffle, fork', () => {
    const rng = createRng(1);
    expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']));
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
    const input = [1, 2, 3, 4, 5, 6];
    const shuffled = rng.shuffle(input);
    expect(shuffled).toHaveLength(6);
    expect([...shuffled].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect(createRng(1).fork().next()).toBe(createRng(1).fork().next());
  });

  it('guards bad arguments', () => {
    expect(() => createRng(Number.NaN)).toThrow();
    expect(() => createRng(1).pick([])).toThrow();
    expect(() => createRng(1).int(3, 1)).toThrow();
    expect(() => createRng(1).int(1.5, 2)).toThrow();
  });
});
