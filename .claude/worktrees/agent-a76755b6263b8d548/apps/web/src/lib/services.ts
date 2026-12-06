/**
 * Composition root (doc 11 §2): the ONLY file in the web app that imports data adapters
 * (ESLint exempts exactly this path). Everything else reaches the services through
 * `@hrms/app-core` hooks.
 *
 * - `demo`: `@hrms/adapter-mock`, loaded with a dynamic `import()` so it is code-split and
 *   never requested when a deployment disables demo mode.
 * - `live`: `@hrms/adapter-rest` arrives in Stage C (B30); until then building live
 *   services fails with `LIVE_NOT_CONFIGURED`, which the login page shows inline.
 */
import type { DemoFault } from '@hrms/adapter-mock';
import { AppError, createServices } from '@hrms/data-access';
import type { AdapterLoaders, HrmsServices, RuntimeConfig } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { env } from '@/config/env';
import { webStorage } from './storage';

/** The validated env as the adapters' `RuntimeConfig`. */
export const runtimeConfig: RuntimeConfig = {
  dataModes: env.dataModes,
  defaultMode: env.defaultMode,
  apiBaseUrl: env.apiBaseUrl ?? null,
  apiProfile: env.apiProfile,
  demoLatencyMs: env.demoLatencyMs,
};

const LIVE_NOT_CONFIGURED_MESSAGE =
  'Live backend not configured yet. Try demo mode: it runs entirely in your browser.';

const loaders: AdapterLoaders = {
  demo: async (context) => (await import('@hrms/adapter-mock')).mockAdapterLoader(context),
  // TODO(B30): `(await import('@hrms/adapter-rest')).restAdapterLoader(context)` when
  // `config.apiBaseUrl` is set.
  live: (context) =>
    Promise.reject(
      new AppError('server', 'LIVE_NOT_CONFIGURED', LIVE_NOT_CONFIGURED_MESSAGE, {
        details: { apiBaseUrl: context.config.apiBaseUrl },
      }),
    ),
};

/** `ServicesProvider`'s `createServicesForMode`: builds the services for one mode. */
export function createServicesForMode(mode: DataMode): Promise<HrmsServices> {
  return createServices({ mode, config: runtimeConfig, storage: webStorage, loaders });
}

/**
 * Apply a `?demoFault=network|server|slow` value to demo services (doc 11 §5.2); any other
 * value (or none) clears the fault. A no-op for services not built by the mock adapter.
 */
export async function applyDemoFault(
  services: HrmsServices,
  value: string | null,
): Promise<DemoFault | null> {
  const { getMockAdapterHandle, parseDemoFault } = await import('@hrms/adapter-mock');
  const handle = getMockAdapterHandle(services);
  if (!handle) return null;
  const fault = parseDemoFault(value);
  handle.setFault(fault);
  return fault;
}
