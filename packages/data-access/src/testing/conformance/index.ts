import type { HrmsServices } from '../../services';
import { appErrorConformance } from './app-error.suite';
import { runConformance } from './define';
import type { ConformanceOptions, ConformanceSuite } from './define';
import { sessionConformance } from './session.suite';

/** Suites every adapter must pass from B08 on (auth + me only). */
export const CORE_SUITES: readonly ConformanceSuite[] = [
  sessionConformance(),
  appErrorConformance(),
];

/**
 * Run the conformance kit against an adapter.
 *
 * @example
 * // packages/adapter-mock/src/conformance.test.ts
 * defineConformanceSuite('adapter-mock', () => createMockServices({ storage: createMemoryStorage(), … }), {
 *   suites: [
 *     ...CORE_SUITES,
 *     pagingConformance({ name: 'employees.list', persona: 'admin', list: (s, q) => s.employees.list(q),
 *       id: (e) => e.id, sort: { field: 'lastName', value: (e) => e.lastName } }),
 *   ],
 * });
 */
export function defineConformanceSuite(
  name: string,
  makeServices: () => Promise<HrmsServices> | HrmsServices,
  options: Partial<ConformanceOptions> = {},
): void {
  runConformance(name, makeServices, {
    ...options,
    suites: options.suites ?? CORE_SUITES,
  });
}

export { CORE_ERROR_PROBES, appErrorConformance, expectAppError } from './app-error.suite';
export type { ErrorProbe } from './app-error.suite';
export { defineSuite } from './define';
export type { ConformanceHarness, ConformanceOptions, ConformanceSuite } from './define';
export { pagingConformance } from './paging.suite';
export type { PagingTarget } from './paging.suite';
export { sessionConformance } from './session.suite';
