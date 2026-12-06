import type { StorageDriver } from '@hrms/data-access';
import { DEMO_COLLECTIONS, DEMO_DATASET_SCHEMA_VERSION } from '@hrms/mock-data';
import type { DemoDataset } from '@hrms/mock-data';
import { timers } from '../engine/timers';
import type { MockDb } from './mock-db';

/** `hrms.demo.db.v{schemaVersion}` (doc 11 §5.2). */
export const DEMO_DB_STORAGE_KEY = `hrms.demo.db.v${DEMO_DATASET_SCHEMA_VERSION}`;

/** Builds a fresh dataset (injected; the default calls `generateDemoDataset`). */
export type SeedFn = () => DemoDataset;

export type LoadReason = 'stored' | 'missing' | 'schema-mismatch' | 'corrupt';

export interface LoadResult {
  dataset: DemoDataset;
  /** Why the dataset came from where it did (`stored` = read back from storage). */
  reason: LoadReason;
}

function isUsableDataset(value: unknown): value is DemoDataset {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<Record<string, unknown>>;
  const meta = candidate.meta as { schemaVersion?: unknown } | undefined;
  if (meta?.schemaVersion !== DEMO_DATASET_SCHEMA_VERSION) return false;
  if (typeof candidate.organization !== 'object' || typeof candidate.settings !== 'object') {
    return false;
  }
  return DEMO_COLLECTIONS.every((name) => Array.isArray(candidate[name]));
}

/**
 * Read the dataset from storage. Re-seeds (and saves the seed) when the data is missing,
 * of another schema version or does not parse.
 */
export async function loadDataset(storage: StorageDriver, seed: SeedFn): Promise<LoadResult> {
  const raw = await storage.get(DEMO_DB_STORAGE_KEY);
  let reason: LoadReason = 'missing';
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isUsableDataset(parsed)) return { dataset: parsed, reason: 'stored' };
      reason =
        (parsed as { meta?: { schemaVersion?: unknown } } | null)?.meta?.schemaVersion !==
        DEMO_DATASET_SCHEMA_VERSION
          ? 'schema-mismatch'
          : 'corrupt';
    } catch {
      reason = 'corrupt';
    }
  }
  const dataset = seed();
  await saveDataset(storage, dataset);
  return { dataset, reason };
}

export async function saveDataset(storage: StorageDriver, dataset: DemoDataset): Promise<void> {
  await storage.set(DEMO_DB_STORAGE_KEY, JSON.stringify(dataset));
}

export interface Persistence {
  /** Save soon (debounced). Called automatically after every DB mutation. */
  schedule(): void;
  /** Save now if there are unsaved changes; resolves when written. */
  flush(): Promise<void>;
  /** The last save error, if the most recent save failed (e.g. storage quota). */
  readonly lastError: unknown;
  /** Stop listening to the DB and cancel a pending save. */
  dispose(): void;
}

export interface PersistenceOptions {
  /** Debounce for automatic saves. Default 250 ms. */
  debounceMs?: number;
}

/** Keep `db` saved in `storage`: debounced after mutations, immediately on `flush()`. */
export function createPersistence(
  db: MockDb,
  storage: StorageDriver,
  options: PersistenceOptions = {},
): Persistence {
  const debounceMs = options.debounceMs ?? 250;
  let handle: unknown = null;
  let inFlight: Promise<void> = Promise.resolve();
  let lastError: unknown = undefined;

  const cancel = (): void => {
    if (handle !== null) timers.clear(handle);
    handle = null;
  };

  const save = (): Promise<void> => {
    cancel();
    inFlight = inFlight.then(async () => {
      if (!db.dirty) return;
      db.markClean();
      try {
        await saveDataset(storage, db.data);
        lastError = undefined;
      } catch (error) {
        lastError = error;
      }
    });
    return inFlight;
  };

  const schedule = (): void => {
    cancel();
    handle = timers.set(() => {
      handle = null;
      void save();
    }, debounceMs);
  };

  const unsubscribe = db.subscribe(schedule);

  return {
    schedule,
    flush: save,
    get lastError() {
      return lastError;
    },
    dispose() {
      cancel();
      unsubscribe();
    },
  };
}
