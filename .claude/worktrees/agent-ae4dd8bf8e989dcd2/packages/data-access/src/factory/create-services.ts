import type { DataMode } from '@hrms/domain';
import { AppError } from '../errors/app-error';
import type { HrmsServices } from '../services';
import type { StorageDriver } from '../storage/storage-driver';
import { systemClock } from './clock';
import type { Clock } from './clock';
import type { RuntimeConfig } from './runtime-config';

/** Everything an adapter gets when it is built. */
export interface AdapterContext {
  mode: DataMode;
  config: RuntimeConfig;
  storage: StorageDriver;
  clock: Clock;
}

/** Builds the services for one mode, typically via dynamic `import()` (code splitting). */
export type AdapterLoader = (context: AdapterContext) => Promise<HrmsServices>;

/**
 * Adapters are injected by the composition root, so data-access never imports one:
 * @example
 * const loaders: AdapterLoaders = {
 *   demo: async (ctx) => (await import('@hrms/adapter-mock')).createMockServices(ctx),
 *   live: async (ctx) => (await import('@hrms/adapter-rest')).createRestServices(ctx),
 * };
 */
export type AdapterLoaders = Partial<Record<DataMode, AdapterLoader>>;

export interface CreateServicesOptions {
  mode: DataMode;
  config: RuntimeConfig;
  storage: StorageDriver;
  loaders: AdapterLoaders;
  /** Defaults to the system clock. */
  clock?: Clock;
}

/**
 * Build the service aggregate for a mode.
 * @throws AppError('server', 'MODE_NOT_AVAILABLE') when the mode is not enabled in
 *   `config.dataModes` or no loader is registered for it.
 */
export async function createServices(options: CreateServicesOptions): Promise<HrmsServices> {
  const { mode, config, storage, loaders } = options;
  const loader = loaders[mode];
  if (!config.dataModes.includes(mode) || !loader) {
    throw new AppError(
      'server',
      'MODE_NOT_AVAILABLE',
      `Data mode "${mode}" is not available. Enabled modes: ${config.dataModes.join(', ') || 'none'}.`,
      { details: { mode, enabled: [...config.dataModes], registered: Object.keys(loaders) } },
    );
  }
  return loader({ mode, config, storage, clock: options.clock ?? systemClock });
}
