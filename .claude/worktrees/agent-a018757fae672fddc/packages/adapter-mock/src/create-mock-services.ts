import { DEFAULT_RUNTIME_CONFIG, systemClock } from '@hrms/data-access';
import type {
  AdapterLoader,
  Clock,
  HrmsServices,
  LatencyRange,
  StorageDriver,
} from '@hrms/data-access';
import type { TimeZone } from '@hrms/domain';
import { generateDemoDataset } from '@hrms/mock-data';
import { instantToZonedDate } from '@hrms/shared-utils';
import { createMockContext } from './context';
import type { MockConfig, MockContext } from './context';
import { createMockDb } from './db/mock-db';
import type { MockDb } from './db/mock-db';
import { createPersistence, loadDataset } from './db/persistence';
import type { LoadReason, SeedFn } from './db/persistence';
import { createActorStore } from './engine/actor';
import { createEngineClock } from './engine/clock';
import { createFaultInjector } from './engine/faults';
import type { DemoFault } from './engine/faults';
import { createIdGenerator } from './engine/ids';
import { NO_LATENCY, createLatency } from './engine/latency';
import { wrapServices } from './engine/with-engine';
import { buildMockServices } from './services';

/** Organization zone used when generating the default dataset. */
export const DEFAULT_DEMO_TIME_ZONE: TimeZone = 'Asia/Kolkata';
/** PRNG seed of the default dataset (doc 11 §5.3). */
export const DEFAULT_DEMO_SEED = 42;

export interface CreateMockServicesOptions {
  /** Where the mock DB and the demo session live (localStorage, AsyncStorage, memory). */
  storage: StorageDriver;
  /** Defaults to the system clock. */
  clock?: Clock;
  /** Simulated latency. Default: none (`{ min: 0, max: 0 }`); the loader passes the config's. */
  latency?: LatencyRange;
  /**
   * Builds a fresh dataset when storage is empty / outdated / corrupt, and on reset.
   * Default: `generateDemoDataset({ seed: 42, today, timeZone })`. Tests inject a fixture.
   */
  seed?: SeedFn;
  config?: Partial<MockConfig>;
  /** Initial simulated fault (the web app reads `?demoFault=`). */
  fault?: DemoFault | null;
  /** Delay of the `slow` fault. Default 3000 ms. */
  slowFaultMs?: number;
  /** Debounce of automatic saves. Default 250 ms. */
  saveDebounceMs?: number;
}

/** The services plus engine controls, for tests and devtools. */
export interface MockAdapterHandle {
  services: HrmsServices;
  db: MockDb;
  ctx: MockContext;
  /** How the dataset was obtained at start-up. */
  loadReason: LoadReason;
  setFault: (fault: DemoFault | null) => void;
  getFault: () => DemoFault | null;
  /** Write pending changes to storage now. */
  flush: () => Promise<void>;
  /** Stop the debounced saver (tests). */
  dispose: () => void;
}

const handles = new WeakMap<HrmsServices, MockAdapterHandle>();

/** Build the demo adapter and return its handle. */
export async function createMockAdapter(
  options: CreateMockServicesOptions,
): Promise<MockAdapterHandle> {
  const clock = options.clock ?? systemClock;
  const config: MockConfig = {
    runtime: options.config?.runtime ?? null,
    seedTimeZone: options.config?.seedTimeZone ?? DEFAULT_DEMO_TIME_ZONE,
    seed: options.config?.seed ?? DEFAULT_DEMO_SEED,
  };
  const seed: SeedFn =
    options.seed ??
    (() =>
      generateDemoDataset({
        seed: config.seed,
        today: instantToZonedDate(clock.now(), config.seedTimeZone),
        timeZone: config.seedTimeZone,
      }));

  const { dataset, reason } = await loadDataset(options.storage, seed);
  const db = createMockDb(dataset, { now: () => clock.now().toISOString() });
  db.markClean();
  const persistence = createPersistence(db, options.storage, {
    ...(options.saveDebounceMs !== undefined ? { debounceMs: options.saveDebounceMs } : {}),
  });
  const session = createActorStore(db, options.storage);
  await session.restore();
  const faults = createFaultInjector({
    initial: options.fault ?? null,
    ...(options.slowFaultMs !== undefined ? { slowMs: options.slowFaultMs } : {}),
  });

  const ctx = createMockContext({
    db,
    clock: createEngineClock(clock, () => db.data.organization.timeZone),
    ids: createIdGenerator(db, () => clock.now()),
    config,
    session,
    latency: createLatency(options.latency ?? NO_LATENCY),
    faults,
    persistence,
    seed,
  });

  const services = wrapServices(ctx, buildMockServices(ctx));
  const handle: MockAdapterHandle = {
    services,
    db,
    ctx,
    loadReason: reason,
    setFault: (fault) => {
      faults.set(fault);
    },
    getFault: () => faults.get(),
    flush: () => persistence.flush(),
    dispose: () => {
      persistence.dispose();
    },
  };
  handles.set(services, handle);
  return handle;
}

/** Build the demo-mode `HrmsServices` (doc 11 §5). */
export async function createMockServices(
  options: CreateMockServicesOptions,
): Promise<HrmsServices> {
  return (await createMockAdapter(options)).services;
}

/** The engine handle behind services built by this package (devtools, fault toggles). */
export function getMockAdapterHandle(services: HrmsServices): MockAdapterHandle | undefined {
  return handles.get(services);
}

/**
 * `AdapterLoader` for `createServices({ loaders: { demo: … } })`. Apps usually wrap it in a
 * dynamic import so the demo chunk is code-split:
 * `demo: async (ctx) => (await import('@hrms/adapter-mock')).mockAdapterLoader(ctx)`.
 */
export const mockAdapterLoader: AdapterLoader = (context) =>
  createMockServices({
    storage: context.storage,
    clock: context.clock,
    latency: context.config.demoLatencyMs,
    config: { runtime: context.config },
  });

/** Default config re-exported for callers that build options by hand. */
export const DEFAULT_MOCK_LATENCY: LatencyRange = DEFAULT_RUNTIME_CONFIG.demoLatencyMs;
