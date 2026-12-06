import type { StorageDriver } from '@hrms/data-access';
import { DATA_MODES } from '@hrms/domain';
import type { CurrentUser, DataMode } from '@hrms/domain';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';

/**
 * - `idle`: nothing checked yet (services still loading)
 * - `restoring`: asking the adapter for an existing session
 * - `authenticated` / `anonymous`: known
 */
export type SessionStatus = 'idle' | 'restoring' | 'authenticated' | 'anonymous';

export interface SessionState {
  /** The data mode of the services currently in use. */
  mode: DataMode;
  status: SessionStatus;
  user: CurrentUser | null;
}

export type SessionStore = StoreApi<SessionState>;

/** One store per `ServicesProvider` (no module singleton, so tests and apps stay isolated). */
export function createSessionStore(
  initial: Partial<SessionState> & { mode: DataMode },
): SessionStore {
  return createStore<SessionState>()(() => ({ status: 'idle', user: null, ...initial }));
}

/** The chosen mode is remembered here (doc 11 §8). Never tokens. */
export const MODE_STORAGE_KEY = 'hrms.mode';

/** The persisted mode, if valid (and allowed when `allowed` is given). */
export async function readPersistedMode(
  storage: StorageDriver,
  allowed: readonly DataMode[] = DATA_MODES,
): Promise<DataMode | null> {
  try {
    const value = await storage.get(MODE_STORAGE_KEY);
    return allowed.find((m) => m === value) ?? null;
  } catch {
    return null;
  }
}

export async function persistMode(storage: StorageDriver, mode: DataMode): Promise<void> {
  try {
    await storage.set(MODE_STORAGE_KEY, mode);
  } catch {
    // Persisting the preference is best effort.
  }
}
