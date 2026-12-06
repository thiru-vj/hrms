import { AppError } from '@hrms/data-access';
import type { ServiceName } from '@hrms/data-access';

/** A method that always rejects (asynchronously). Assignable to any async service method. */
export type StubMethod = (...args: unknown[]) => Promise<never>;

/**
 * Placeholder methods for services whose feature batch has not landed yet:
 * `const todo = notImplemented('leave'); return { apply: todo('apply'), … }`.
 * Each rejects with `AppError('server', 'NOT_IMPLEMENTED_IN_DEMO')` naming the method.
 */
export function notImplemented(service: ServiceName): (method: string) => StubMethod {
  return (method) => () =>
    Promise.reject(
      new AppError(
        'server',
        'NOT_IMPLEMENTED_IN_DEMO',
        `${service}.${method} is not implemented in demo mode yet.`,
        { details: { service, method } },
      ),
    );
}
