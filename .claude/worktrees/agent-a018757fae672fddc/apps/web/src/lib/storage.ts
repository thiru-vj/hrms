import type { StorageDriver } from '@hrms/data-access';

/** The browser's localStorage, or `null` on the server / when access is blocked. */
function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    // Some privacy modes throw on access.
    return null;
  }
}

/**
 * `StorageDriver` over `localStorage` (doc 11 §5.2): holds the chosen mode (`hrms.mode`), the
 * demo database and the demo session. SSR-safe: on the server (or when storage is blocked)
 * reads return nothing and writes are dropped. Quota errors are reported to the caller.
 */
export function createLocalStorageDriver(): StorageDriver {
  return {
    get: (key) => Promise.resolve(browserStorage()?.getItem(key) ?? null),
    set: (key, value) => {
      try {
        browserStorage()?.setItem(key, value);
        return Promise.resolve();
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
    },
    remove: (key) => {
      browserStorage()?.removeItem(key);
      return Promise.resolve();
    },
    keys: (prefix = '') => {
      const storage = browserStorage();
      if (!storage) return Promise.resolve([]);
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key?.startsWith(prefix)) keys.push(key);
      }
      return Promise.resolve(keys);
    },
  };
}

/** The app's single storage driver. */
export const webStorage: StorageDriver = createLocalStorageDriver();
