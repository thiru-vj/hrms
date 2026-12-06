import { describe, expect, it } from 'vitest';
import type { EmployeeId } from '../../ids';
import {
  assertNoManagerCycle,
  formatEmployeeCode,
  fullName,
  initials,
  nextEmployeeCode,
  nextEmployeeCodeAfter,
  parseEmployeeCode,
  wouldCreateManagerCycle,
} from './employees';

const id = (s: string): EmployeeId => s as EmployeeId;
// A ← B ← C (C reports to B, B reports to A); D has no manager.
const managers = new Map<EmployeeId, EmployeeId | null>([
  [id('A'), null],
  [id('B'), id('A')],
  [id('C'), id('B')],
  [id('D'), null],
]);

describe('manager cycles', () => {
  it.each([
    ['self as manager', 'A', 'A', true],
    ['A→B→A (direct)', 'A', 'B', true],
    ['A→C→B→A (indirect)', 'A', 'C', true],
    ['C under A is fine', 'C', 'A', false],
    ['D under C is fine', 'D', 'C', false],
    ['clearing the manager', 'A', null, false],
    ['unknown manager', 'A', 'Z', false],
  ] as const)('%s → %s', (_name, employee, manager, expected) => {
    expect(
      wouldCreateManagerCycle(id(employee), manager === null ? null : id(manager), managers),
    ).toBe(expected);
  });

  it('accepts a lookup function and tolerates pre-existing cycles elsewhere', () => {
    const broken = new Map<EmployeeId, EmployeeId | null>([
      [id('X'), id('Y')],
      [id('Y'), id('X')],
    ]);
    expect(wouldCreateManagerCycle(id('A'), id('X'), (e) => broken.get(e))).toBe(false);
  });

  it('assertNoManagerCycle throws MANAGER_CYCLE', () => {
    expect(() => {
      assertNoManagerCycle(id('A'), id('C'), managers);
    }).toThrow(expect.objectContaining({ code: 'MANAGER_CYCLE', field: 'reportingManagerId' }));
    expect(() => {
      assertNoManagerCycle(id('D'), id('C'), managers);
    }).not.toThrow();
  });
});

describe('employee codes', () => {
  it.each([
    [1, 'EMP-00001'],
    [42, 'EMP-00042'],
    [123456, 'EMP-123456'],
  ])('%s → %s', (n, code) => {
    expect(formatEmployeeCode(n)).toBe(code);
    expect(parseEmployeeCode(code)).toBe(n);
  });

  it('allocates the next code', () => {
    expect(nextEmployeeCode(42)).toEqual({ code: 'EMP-00042', nextValue: 43 });
    expect(nextEmployeeCodeAfter(['EMP-00007', 'EMP-00041', 'X-1'])).toBe('EMP-00042');
    expect(nextEmployeeCodeAfter([])).toBe('EMP-00001');
  });

  it('rejects bad input', () => {
    expect(() => formatEmployeeCode(0)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    );
    expect(() => formatEmployeeCode(1.5)).toThrow();
    expect(parseEmployeeCode('EMP-42')).toBeNull();
  });
});

describe('names', () => {
  it('full name and initials', () => {
    expect(fullName(' Jordan ', 'Lee')).toBe('Jordan Lee');
    expect(fullName('Cher', '')).toBe('Cher');
    expect(initials('Jordan Lee')).toBe('JL');
    expect(initials('mary jane van der berg')).toBe('MB');
    expect(initials('Cher')).toBe('C');
    expect(initials('  ')).toBe('');
  });
});
