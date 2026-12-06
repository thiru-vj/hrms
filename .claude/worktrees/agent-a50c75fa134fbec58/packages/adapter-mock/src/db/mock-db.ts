import { AppError } from '@hrms/data-access';
import { DEMO_COLLECTIONS } from '@hrms/mock-data';
import type { DemoCollection, DemoDataset } from '@hrms/mock-data';

/** One row of a collection, e.g. `Row<'employees'>` = `EmployeeRow`. */
export type Row<C extends DemoCollection> = DemoDataset[C][number];

/** Dataset entries that are single objects rather than arrays. */
export type DemoSingleton = Exclude<keyof DemoDataset, DemoCollection>;

/** A patch for `update`: changed fields, or a function of the current row. */
export type RowPatch<C extends DemoCollection> =
  Partial<Row<C>> | ((current: Readonly<Row<C>>) => Partial<Row<C>>);

export interface UpdateOptions {
  /**
   * Optimistic-concurrency check: when given and the stored row's `version` differs,
   * `update` throws `AppError('conflict', 'VERSION_CONFLICT')`.
   */
  expectedVersion?: number;
}

export type MockDbListener = () => void;

/**
 * Typed in-memory database over the {@link DemoDataset} collections.
 *
 * Rows are **immutable**: they are shallow-frozen, and every mutation replaces the row and
 * the collection array. Never mutate a row you read; call {@link MockDb.update}.
 */
export interface MockDb {
  /** The whole dataset (read-only view; arrays and rows are frozen). */
  readonly data: Readonly<DemoDataset>;
  /** `true` after a mutation until {@link MockDb.markClean} (used by persistence). */
  readonly dirty: boolean;

  get<C extends DemoCollection>(collection: C): readonly Row<C>[];
  findById<C extends DemoCollection>(collection: C, id: string): Row<C> | undefined;
  /** Like `findById` but throws `AppError('not_found')`. */
  getById<C extends DemoCollection>(collection: C, id: string): Row<C>;
  query<C extends DemoCollection>(collection: C, predicate: (row: Row<C>) => boolean): Row<C>[];

  insert<C extends DemoCollection>(collection: C, row: Row<C>): Row<C>;
  /**
   * Merge `patch` into the row. Rows with a numeric `version` get it bumped by one and
   * rows with `updatedAt` get the current instant. Unknown id → `not_found`.
   */
  update<C extends DemoCollection>(
    collection: C,
    id: string,
    patch: RowPatch<C>,
    options?: UpdateOptions,
  ): Row<C>;
  /** Remove a row and return it. Unknown id → `not_found`. */
  remove<C extends DemoCollection>(collection: C, id: string): Row<C>;
  /** Replace a singleton (`organization`, `settings`, `meta`, `sequences`). */
  setSingleton<K extends DemoSingleton>(key: K, value: DemoDataset[K]): DemoDataset[K];

  /**
   * Run `fn` atomically: on throw (or rejection) every change made inside is rolled back.
   * Nested transactions are flattened into the outermost one.
   */
  transaction<T>(fn: () => T): T;

  /** Swap the entire dataset (load / reset). Marks the DB dirty. */
  replace(dataset: DemoDataset): void;
  /** Plain JSON copy of the current dataset. */
  toJSON(): DemoDataset;
  markClean(): void;
  /** Called after every mutation (including rollbacks). Returns an unsubscribe function. */
  subscribe(listener: MockDbListener): () => void;
}

export interface CreateMockDbOptions {
  /** Instant stamped into `updatedAt` on update. Defaults to the system time. */
  now?: () => string;
}

interface WithId {
  id: string;
}

function freezeRows(dataset: DemoDataset): DemoDataset {
  const copy = { ...dataset };
  for (const name of DEMO_COLLECTIONS) {
    const rows = (dataset[name] as readonly object[] | undefined) ?? [];
    (copy as Record<string, unknown>)[name] = Object.freeze(rows.map((r) => Object.freeze(r)));
  }
  return copy;
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

export function createMockDb(initial: DemoDataset, options: CreateMockDbOptions = {}): MockDb {
  const now = options.now ?? (() => new Date().toISOString());
  let state = freezeRows(initial);
  let dirty = false;
  let depth = 0;
  let snapshot: DemoDataset | null = null;
  const listeners = new Set<MockDbListener>();
  const indexes = new Map<
    DemoCollection,
    { rows: readonly unknown[]; byId: Map<string, unknown> }
  >();

  const changed = (): void => {
    dirty = true;
    for (const listener of listeners) listener();
  };

  const rowsOf = <C extends DemoCollection>(collection: C): readonly Row<C>[] => state[collection];

  const indexOf = (collection: DemoCollection): Map<string, unknown> => {
    const rows = state[collection] as readonly WithId[];
    const cached = indexes.get(collection);
    if (cached?.rows === rows) return cached.byId;
    const byId = new Map<string, unknown>(rows.map((r) => [r.id, r]));
    indexes.set(collection, { rows, byId });
    return byId;
  };

  const write = <C extends DemoCollection>(collection: C, rows: Row<C>[]): void => {
    state = { ...state, [collection]: Object.freeze(rows) };
    changed();
  };

  const notFound = (collection: string, id: string): AppError =>
    new AppError('not_found', 'NOT_FOUND', undefined, { details: { collection, id } });

  const db: MockDb = {
    get data() {
      return state;
    },
    get dirty() {
      return dirty;
    },

    get: rowsOf,

    findById(collection, id) {
      return indexOf(collection).get(id) as Row<typeof collection> | undefined;
    },

    getById(collection, id) {
      const row = db.findById(collection, id);
      if (row === undefined) throw notFound(collection, id);
      return row;
    },

    query(collection, predicate) {
      return rowsOf(collection).filter(predicate);
    },

    insert(collection, row) {
      const { id } = row as WithId;
      if (indexOf(collection).has(id)) {
        throw new AppError('server', 'SERVER_ERROR', `Duplicate id "${id}" in ${collection}.`);
      }
      const frozen = Object.freeze({ ...(row as object) }) as Row<typeof collection>;
      write(collection, [...rowsOf(collection), frozen]);
      return frozen;
    },

    update(collection, id, patch, updateOptions = {}) {
      const rows = rowsOf(collection);
      const index = rows.findIndex((r) => (r as WithId).id === id);
      const current = rows[index];
      if (current === undefined) throw notFound(collection, id);
      const stored = current as Record<string, unknown>;
      const hasVersion = typeof stored.version === 'number';
      if (
        updateOptions.expectedVersion !== undefined &&
        hasVersion &&
        stored.version !== updateOptions.expectedVersion
      ) {
        throw new AppError('conflict', 'VERSION_CONFLICT', undefined, {
          details: {
            collection,
            id,
            expectedVersion: updateOptions.expectedVersion,
            actualVersion: stored.version,
          },
        });
      }
      const changes = typeof patch === 'function' ? patch(current) : patch;
      const next: Record<string, unknown> = { ...stored, ...changes, id };
      if (hasVersion) next.version = (stored.version as number) + 1;
      if ('updatedAt' in stored) next.updatedAt = now();
      const frozen = Object.freeze(next) as Row<typeof collection>;
      const copy = [...rows];
      copy[index] = frozen;
      write(collection, copy);
      return frozen;
    },

    remove(collection, id) {
      const rows = rowsOf(collection);
      const row = db.findById(collection, id);
      if (row === undefined) throw notFound(collection, id);
      write(
        collection,
        rows.filter((r) => r !== row),
      );
      return row;
    },

    setSingleton(key, value) {
      state = { ...state, [key]: value };
      changed();
      return value;
    },

    transaction<T>(fn: () => T): T {
      if (depth > 0) return fn();
      snapshot = state;
      depth = 1;
      const rollback = (): void => {
        if (snapshot && state !== snapshot) {
          state = snapshot;
          changed();
        }
      };
      const end = (): void => {
        depth = 0;
        snapshot = null;
      };
      let result: T;
      try {
        result = fn();
      } catch (error) {
        rollback();
        end();
        throw error;
      }
      if (isThenable(result)) {
        return Promise.resolve(result).then(
          (value) => {
            end();
            return value;
          },
          (error: unknown) => {
            rollback();
            end();
            throw error;
          },
        ) as T;
      }
      end();
      return result;
    },

    replace(dataset) {
      state = freezeRows(dataset);
      indexes.clear();
      changed();
    },

    toJSON() {
      return JSON.parse(JSON.stringify(state)) as DemoDataset;
    },

    markClean() {
      dirty = false;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return db;
}
