import { createMemoryStorage, isAppError } from '@hrms/data-access';
import { DEMO_DATASET_SCHEMA_VERSION } from '@hrms/mock-data';
import { describe, expect, it, vi } from 'vitest';
import { FIXTURE_IDS, createFixtureDataset } from '../testing/fixture';
import { createMockDb } from './mock-db';
import { DEMO_DB_STORAGE_KEY, createPersistence, loadDataset } from './persistence';

const NOW = '2026-12-07T04:30:00.000Z';
const staffId = FIXTURE_IDS.employees.staff;

function makeDb() {
  return createMockDb(createFixtureDataset(), { now: () => NOW });
}

describe('mock db', () => {
  it('reads collections and finds by id', () => {
    const db = makeDb();
    expect(db.get('employees')).toHaveLength(7);
    expect(db.findById('employees', staffId)?.fullName).toBe('Jordan Lee');
    expect(db.findById('employees', 'missing')).toBeUndefined();
    expect(
      db.query('employees', (e) => e.manager?.id === FIXTURE_IDS.employees.manager),
    ).toHaveLength(4);
    expect(() => db.getById('employees', 'missing')).toThrow(
      expect.objectContaining({ kind: 'not_found', code: 'NOT_FOUND' }),
    );
  });

  it('rows are frozen; update replaces them, bumps version and stamps updatedAt', () => {
    const db = makeDb();
    const before = db.getById('employees', staffId);
    expect(Object.isFrozen(before)).toBe(true);
    const after = db.update('employees', staffId, { phone: '+91 90000 00000' });
    expect(after).not.toBe(before);
    expect(after).toMatchObject({ phone: '+91 90000 00000', version: 2, updatedAt: NOW });
    expect(before.phone).toBeNull();
    expect(db.findById('employees', staffId)).toBe(after);
    expect(db.dirty).toBe(true);
  });

  it('update with a stale version → conflict VERSION_CONFLICT, no change', () => {
    const db = makeDb();
    db.update('employees', staffId, { phone: '1' }, { expectedVersion: 1 });
    let caught: unknown;
    try {
      db.update('employees', staffId, { phone: '2' }, { expectedVersion: 1 });
    } catch (error) {
      caught = error;
    }
    expect(isAppError(caught)).toBe(true);
    expect(caught).toMatchObject({ kind: 'conflict', code: 'VERSION_CONFLICT' });
    expect(db.getById('employees', staffId)).toMatchObject({ phone: '1', version: 2 });
  });

  it('insert rejects duplicate ids; remove deletes', () => {
    const db = makeDb();
    const row = { ...db.getById('departments', FIXTURE_IDS.departments.finance) };
    expect(() => db.insert('departments', row)).toThrow(/Duplicate id/);
    db.remove('departments', row.id);
    expect(db.findById('departments', row.id)).toBeUndefined();
    db.insert('departments', row);
    expect(db.findById('departments', row.id)).toEqual(row);
  });

  it('transaction rolls back every change on throw', () => {
    const db = makeDb();
    const original = db.data;
    expect(() =>
      db.transaction(() => {
        db.update('employees', staffId, { phone: 'x' });
        db.remove('departments', FIXTURE_IDS.departments.finance);
        db.setSingleton('sequences', { employeeCode: 99 });
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(db.data).toBe(original);
    expect(db.getById('employees', staffId).phone).toBeNull();
    expect(db.data.sequences.employeeCode).toBe(7);
  });

  it('nested transactions are flattened into the outer one', () => {
    const db = makeDb();
    expect(() =>
      db.transaction(() => {
        db.transaction(() => db.update('employees', staffId, { phone: 'inner' }));
        throw new Error('outer fails');
      }),
    ).toThrow('outer fails');
    expect(db.getById('employees', staffId).phone).toBeNull();

    const result = db.transaction(() => {
      try {
        db.transaction(() => {
          db.update('employees', staffId, { phone: 'kept' });
          throw new Error('inner fails');
        });
      } catch {
        // swallowed by the caller: the outer transaction still commits
      }
      return 'ok';
    });
    expect(result).toBe('ok');
    expect(db.getById('employees', staffId).phone).toBe('kept');
  });

  it('async transactions roll back on rejection', async () => {
    const db = makeDb();
    await expect(
      db.transaction(async () => {
        db.update('employees', staffId, { phone: 'async' });
        await Promise.resolve();
        throw new Error('later');
      }),
    ).rejects.toThrow('later');
    expect(db.getById('employees', staffId).phone).toBeNull();
  });

  it('notifies subscribers on mutation', () => {
    const db = makeDb();
    const listener = vi.fn();
    const off = db.subscribe(listener);
    db.update('employees', staffId, { phone: 'y' });
    off();
    db.update('employees', staffId, { phone: 'z' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('persistence', () => {
  const seed = () => createFixtureDataset();

  it('seeds and saves when storage is empty, then reads it back', async () => {
    const storage = createMemoryStorage();
    const first = await loadDataset(storage, seed);
    expect(first.reason).toBe('missing');
    expect(storage.snapshot()[DEMO_DB_STORAGE_KEY]).toBeDefined();
    const second = await loadDataset(storage, () => {
      throw new Error('must not re-seed');
    });
    expect(second.reason).toBe('stored');
    expect(second.dataset).toEqual(first.dataset);
  });

  it.each([
    ['corrupt', 'not json{', 'corrupt'],
    [
      'schema-mismatch',
      JSON.stringify({
        ...createFixtureDataset(),
        meta: { schemaVersion: DEMO_DATASET_SCHEMA_VERSION + 1 },
      }),
      'schema-mismatch',
    ],
    [
      'missing collection',
      JSON.stringify({ ...createFixtureDataset(), employees: undefined }),
      'corrupt',
    ],
  ])('re-seeds when %s', async (_name, raw, reason) => {
    const storage = createMemoryStorage({ [DEMO_DB_STORAGE_KEY]: raw });
    const result = await loadDataset(storage, seed);
    expect(result.reason).toBe(reason);
    expect(result.dataset.employees).toHaveLength(7);
    expect(JSON.parse(storage.snapshot()[DEMO_DB_STORAGE_KEY]!)).toEqual(result.dataset);
  });

  it('uses the versioned key', () => {
    expect(DEMO_DB_STORAGE_KEY).toBe(`hrms.demo.db.v${DEMO_DATASET_SCHEMA_VERSION}`);
  });

  it('debounces saves after mutations and flushes on demand', async () => {
    vi.useFakeTimers();
    try {
      const storage = createMemoryStorage();
      const db = makeDb();
      db.markClean();
      const persistence = createPersistence(db, storage, { debounceMs: 100 });
      db.update('employees', staffId, { phone: 'a' });
      db.update('employees', staffId, { phone: 'b' });
      expect(storage.snapshot()[DEMO_DB_STORAGE_KEY]).toBeUndefined();
      await vi.advanceTimersByTimeAsync(100);
      const saved = JSON.parse(storage.snapshot()[DEMO_DB_STORAGE_KEY]!) as ReturnType<
        typeof createFixtureDataset
      >;
      expect(saved.employees.find((e) => e.id === staffId)?.phone).toBe('b');

      db.update('employees', staffId, { phone: 'c' });
      await persistence.flush();
      expect(storage.snapshot()[DEMO_DB_STORAGE_KEY]).toContain('"phone":"c"');
      expect(db.dirty).toBe(false);
      persistence.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
