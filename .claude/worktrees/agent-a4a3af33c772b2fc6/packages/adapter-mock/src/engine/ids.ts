import type { MockDb } from '../db/mock-db';

export interface IdGenerator {
  /**
   * A new id `<prefix>-m<counter>` (e.g. `lr-m00012`). The counter lives in
   * `sequences["id:<prefix>"]`, so ids keep increasing across reloads, and the `m` marks
   * rows created during the demo (seeded ids never contain it).
   */
  next(prefix: string): string;
  /** Next value of a named sequence (e.g. `employeeCode` → 49, 50, …). */
  nextSequence(name: string): number;
  /** A correlation id for audit entries and simulated errors (not persisted). */
  correlationId(): string;
}

export function createIdGenerator(db: MockDb, now: () => Date): IdGenerator {
  let correlation = 0;
  const nextSequence = (name: string): number => {
    const sequences = db.data.sequences;
    const value = (sequences[name] ?? 0) + 1;
    db.setSingleton('sequences', { ...sequences, [name]: value });
    return value;
  };
  return {
    next: (prefix) => `${prefix}-m${String(nextSequence(`id:${prefix}`)).padStart(5, '0')}`,
    nextSequence,
    correlationId: () => {
      correlation += 1;
      return `demo-${now().getTime().toString(36)}-${correlation.toString(36)}`;
    },
  };
}
