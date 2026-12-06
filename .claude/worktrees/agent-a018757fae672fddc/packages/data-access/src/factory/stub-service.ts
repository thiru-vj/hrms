import { AppError } from '../errors/app-error';
import type { ErrorCode } from '../errors/error-codes';
import type { HrmsServices, ServiceName } from '../services';

/**
 * A service whose every method rejects with `AppError('server', code)`.
 * Adapters use it for services they have not implemented yet (B08: `NOT_IMPLEMENTED_IN_DEMO`),
 * and live adapters for demo-only operations (`NOT_SUPPORTED_IN_MODE`).
 *
 * `system.getDataMode` is synchronous by contract, so a stubbed call to it throws instead of
 * returning a rejected promise.
 */
export function createStubService<K extends ServiceName>(
  name: K,
  code: ErrorCode = 'NOT_IMPLEMENTED_IN_DEMO',
): HrmsServices[K] {
  const fail = (method: string): AppError =>
    new AppError('server', code, `${name}.${method} is not implemented in this mode yet.`, {
      details: { service: name, method },
    });
  const target = {};
  return new Proxy(target, {
    get(_target, property) {
      if (typeof property !== 'string' || property === 'then') return undefined;
      if (name === 'system' && property === 'getDataMode') {
        return () => {
          throw fail(property);
        };
      }
      return () => Promise.reject(fail(property));
    },
  }) as HrmsServices[K];
}
