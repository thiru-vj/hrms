import type { HrmsServices, ServiceName } from '@hrms/data-access';
import type { MockContext } from '../context';
import { toMockAppError } from './errors';

/**
 * Run one service call the way a real backend round-trip behaves:
 * 1. fault injection (`network` / `server` reject, `slow` delays)
 * 2. simulated latency
 * 3. the call itself; anything thrown becomes an `AppError` (DomainError → right kind)
 * 4. if the call changed the DB (even when it then failed), persist it before resolving
 *
 * Applied to every method automatically by {@link wrapServices}; services never call it.
 */
export async function withEngine<T>(ctx: MockContext, fn: () => T | Promise<T>): Promise<T> {
  const correlationId = ctx.ids.correlationId();
  try {
    await ctx.faults.apply(correlationId);
    await ctx.latency.delay();
    return await fn();
  } catch (error) {
    throw toMockAppError(error, correlationId);
  } finally {
    if (ctx.db.dirty) await ctx.persistence.flush();
  }
}

/** Methods that are synchronous by contract and must not be wrapped. */
const SYNC_METHODS: Partial<Record<ServiceName, readonly string[]>> = {
  system: ['getDataMode'],
};

/** Wrap every method of one service in {@link withEngine} (works for proxies too). */
export function wrapService<K extends ServiceName>(
  ctx: MockContext,
  name: K,
  service: HrmsServices[K],
): HrmsServices[K] {
  const sync = new Set(SYNC_METHODS[name] ?? []);
  const cache = new Map<PropertyKey, unknown>();
  return new Proxy(service, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver);
      if (typeof value !== 'function' || typeof property !== 'string' || sync.has(property)) {
        return value;
      }
      let wrapped = cache.get(property);
      if (!wrapped) {
        const method = value as (...args: unknown[]) => unknown;
        wrapped = (...args: unknown[]) => withEngine(ctx, () => method.apply(target, args));
        cache.set(property, wrapped);
      }
      return wrapped;
    },
  });
}

/** Wrap every service of the aggregate (done once in `createMockServices`). */
export function wrapServices(ctx: MockContext, services: HrmsServices): HrmsServices {
  const wrapped = {} as Record<ServiceName, unknown>;
  for (const name of Object.keys(services) as ServiceName[]) {
    wrapped[name] = wrapService(ctx, name, services[name]);
  }
  return wrapped as unknown as HrmsServices;
}
