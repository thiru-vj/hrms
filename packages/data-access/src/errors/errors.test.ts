import { DOMAIN_ERROR_CODES, DomainError } from '@hrms/domain';
import type { DomainErrorCode } from '@hrms/domain';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { AppError, hasErrorCode, isAppError, toAppError } from './app-error';
import {
  APP_ERROR_KINDS,
  DEFAULT_ERROR_MESSAGES,
  ERROR_CODES,
  ERROR_CODE_KIND,
  isErrorCode,
} from './error-codes';
import type { ErrorCode } from './error-codes';

describe('error codes', () => {
  it('include every doc 05 code plus the mode codes', () => {
    for (const code of [
      'VALIDATION_ERROR',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'NOT_FOUND',
      'VERSION_CONFLICT',
      'DUPLICATE_CHECK_IN',
      'NOT_CHECKED_IN',
      'LEAVE_OVERLAP',
      'INSUFFICIENT_LEAVE_BALANCE',
      'INVALID_STATE_TRANSITION',
      'RATE_LIMITED',
      'ACCOUNT_LOCKED',
      'NOT_IMPLEMENTED_IN_DEMO',
      'LIVE_NOT_CONFIGURED',
      'MODE_NOT_AVAILABLE',
    ]) {
      expect(isErrorCode(code), code).toBe(true);
    }
    expect(isErrorCode('NOPE')).toBe(false);
  });

  it('cover every domain code, with a kind and a message for each code', () => {
    expectTypeOf<DomainErrorCode>().toExtend<ErrorCode>();
    for (const code of DOMAIN_ERROR_CODES) expect(isErrorCode(code), code).toBe(true);
    for (const code of Object.values(ERROR_CODES)) {
      expect(APP_ERROR_KINDS).toContain(ERROR_CODE_KIND[code]);
      expect(DEFAULT_ERROR_MESSAGES[code].length).toBeGreaterThan(0);
    }
  });
});

describe('AppError', () => {
  it('carries kind, code, message and options', () => {
    const err = new AppError('validation', 'VALIDATION_ERROR', 'Bad', {
      fieldErrors: [{ field: 'endDate', code: 'DATE_BEFORE_START', message: 'x' }],
      correlationId: 'c-1',
      status: 422,
      details: { a: 1 },
    });
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      name: 'AppError',
      kind: 'validation',
      code: 'VALIDATION_ERROR',
      message: 'Bad',
      correlationId: 'c-1',
      status: 422,
    });
    expect(err.toJSON()).toEqual({
      name: 'AppError',
      kind: 'validation',
      code: 'VALIDATION_ERROR',
      message: 'Bad',
      fieldErrors: [{ field: 'endDate', code: 'DATE_BEFORE_START', message: 'x' }],
      correlationId: 'c-1',
    });
  });

  it('defaults the message and supports unknown backend codes', () => {
    expect(new AppError('server', 'MODE_NOT_AVAILABLE').message).toBe(
      DEFAULT_ERROR_MESSAGES.MODE_NOT_AVAILABLE,
    );
    const unknown = new AppError('conflict', 'SOME_NEW_CODE');
    expect(unknown.message).toBe(DEFAULT_ERROR_MESSAGES.UNKNOWN_ERROR);
    expect(unknown.toJSON()).not.toHaveProperty('fieldErrors');
  });

  it('AppError.of uses the default kind', () => {
    expect(AppError.of('LEAVE_OVERLAP').kind).toBe('conflict');
    expect(AppError.of('SELF_APPROVAL_NOT_ALLOWED').kind).toBe('forbidden');
  });

  it('isAppError duck-types foreign copies', () => {
    const foreign = Object.assign(new Error('x'), {
      name: 'AppError',
      kind: 'forbidden',
      code: 'FORBIDDEN',
    });
    expect(isAppError(foreign)).toBe(true);
    expect(
      isAppError(Object.assign(new Error('x'), { name: 'AppError', kind: 'weird', code: 'X' })),
    ).toBe(false);
    expect(isAppError({ name: 'AppError', kind: 'server', code: 'X' })).toBe(false);
    expect(hasErrorCode(AppError.of('NOT_FOUND'), 'NOT_FOUND')).toBe(true);
    expect(hasErrorCode(AppError.of('NOT_FOUND'), 'FORBIDDEN')).toBe(false);
  });
});

describe('toAppError', () => {
  it('passes AppErrors through', () => {
    const err = AppError.of('FORBIDDEN');
    expect(toAppError(err)).toBe(err);
  });

  it('maps DomainErrors by code, with field errors', () => {
    const err = toAppError(
      new DomainError('MANAGER_CYCLE', 'cycle', { field: 'reportingManagerId', details: { a: 1 } }),
    );
    expect(err).toMatchObject({
      kind: 'validation',
      code: 'MANAGER_CYCLE',
      message: 'cycle',
      details: { a: 1 },
    });
    expect(err.fieldErrors).toEqual([
      { field: 'reportingManagerId', code: 'MANAGER_CYCLE', message: 'cycle' },
    ]);
    expect(toAppError(new DomainError('LEAVE_OVERLAP', 'o')).fieldErrors).toBeUndefined();
  });

  it('maps schema issues (Zod) to validation field errors', () => {
    const err = toAppError({
      issues: [
        { path: ['address', 'city'], message: 'Required', code: 'invalid_type' },
        { path: [], message: 'Bad' },
      ],
    });
    expect(err.kind).toBe('validation');
    expect(err.fieldErrors).toEqual([
      { field: 'address.city', code: 'invalid_type', message: 'Required' },
      { field: '', code: 'invalid', message: 'Bad' },
    ]);
  });

  it.each([
    [
      'AbortError',
      Object.assign(new Error('aborted'), { name: 'AbortError' }),
      'network',
      'TIMEOUT',
    ],
    ['fetch TypeError', new TypeError('Failed to fetch'), 'network', 'NETWORK_ERROR'],
    ['plain Error', new Error('boom'), 'server', 'UNKNOWN_ERROR'],
    ['other TypeError', new TypeError('x is not a function'), 'server', 'UNKNOWN_ERROR'],
    ['string', 'boom', 'server', 'UNKNOWN_ERROR'],
    ['null', null, 'server', 'UNKNOWN_ERROR'],
  ])('%s → %s/%s', (_name, input, kind, code) => {
    const err = toAppError(input);
    expect(err.kind).toBe(kind);
    expect(err.code).toBe(code);
    expect(err.cause).toBe(input);
  });
});
