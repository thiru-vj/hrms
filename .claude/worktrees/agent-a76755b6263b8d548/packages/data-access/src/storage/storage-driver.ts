/**
 * Async key/value persistence injected into adapters (doc 11 §5.2).
 * Web: localStorage; mobile: AsyncStorage; tests: {@link createMemoryStorage}.
 * Values are strings; callers serialize (JSON) themselves.
 */
export interface StorageDriver {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Keys starting with `prefix` (all keys when omitted). */
  keys(prefix?: string): Promise<string[]>;
}

export interface MemoryStorageDriver extends StorageDriver {
  /** Synchronous copy of the current contents (test assertions). */
  snapshot(): Record<string, string>;
  clear(): void;
}

export function createMemoryStorage(
  initial: Readonly<Record<string, string>> = {},
): MemoryStorageDriver {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get: (key) => Promise.resolve(data.get(key) ?? null),
    set: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
    keys: (prefix = '') => Promise.resolve([...data.keys()].filter((k) => k.startsWith(prefix))),
    snapshot: () => Object.fromEntries(data),
    clear: () => {
      data.clear();
    },
  };
}
