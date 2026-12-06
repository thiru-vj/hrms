import type { PersonaKey } from '@hrms/domain';
import { expect, it } from 'vitest';
import { isAppError } from '../../errors/app-error';
import { APP_ERROR_KINDS } from '../../errors/error-codes';
import type { AppErrorKind, ErrorCode } from '../../errors/error-codes';
import type { HrmsServices } from '../../services';
import { defineSuite } from './define';
import type { ConformanceSuite } from './define';

/** One call that must fail with a specific AppError. */
export interface ErrorProbe {
  name: string;
  /** Sign in first; omit to call anonymously. */
  persona?: PersonaKey;
  run: (services: HrmsServices) => Promise<unknown>;
  kind: AppErrorKind;
  code: ErrorCode;
}

/**
 * Assert the AppError contract (doc 11 §4) on a rejected call:
 * an `Error`, recognised by `isAppError`, a known `kind`, a string `code` and non-empty
 * `message`, well-formed `fieldErrors` and `correlationId` when present.
 */
export async function expectAppError(
  promise: Promise<unknown>,
  expected: { kind?: AppErrorKind; code?: ErrorCode } = {},
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught, 'expected the call to reject').toBeDefined();
  expect(caught).toBeInstanceOf(Error);
  expect(isAppError(caught), 'adapters must throw AppError only').toBe(true);
  if (!isAppError(caught)) return;
  expect(APP_ERROR_KINDS).toContain(caught.kind);
  expect(typeof caught.code).toBe('string');
  expect(caught.message.length).toBeGreaterThan(0);
  if (caught.fieldErrors !== undefined) {
    expect(Array.isArray(caught.fieldErrors)).toBe(true);
    for (const fe of caught.fieldErrors) {
      expect([typeof fe.field, typeof fe.code, typeof fe.message]).toEqual([
        'string',
        'string',
        'string',
      ]);
    }
  }
  if (caught.correlationId !== undefined) expect(typeof caught.correlationId).toBe('string');
  if (expected.kind) expect(caught.kind).toBe(expected.kind);
  if (expected.code) expect(caught.code).toBe(expected.code);
}

/** Calls every adapter can answer from the first batch on (auth + me). */
export const CORE_ERROR_PROBES: readonly ErrorProbe[] = [
  {
    name: 'me.get without a session → unauthenticated',
    run: (s) => s.me.get(),
    kind: 'unauthenticated',
    code: 'UNAUTHENTICATED',
  },
];

/**
 * AppError shape. Feature batches pass extra probes, e.g.
 * `{ persona: 'staff', run: (s) => s.audit.list({}), kind: 'forbidden', code: 'FORBIDDEN' }`.
 */
export function appErrorConformance(extraProbes: readonly ErrorProbe[] = []): ConformanceSuite {
  return defineSuite('AppError contract', (harness) => {
    for (const probe of [...CORE_ERROR_PROBES, ...extraProbes]) {
      it(probe.name, async () => {
        if (probe.persona) await harness.signIn(probe.persona);
        await expectAppError(probe.run(harness.services()), { kind: probe.kind, code: probe.code });
      });
    }
  });
}
