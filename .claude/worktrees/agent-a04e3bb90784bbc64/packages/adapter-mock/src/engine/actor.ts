import type { StorageDriver } from '@hrms/data-access';
import { permissionsFor } from '@hrms/domain';
import type { Permission, PersonaKey, Role, SessionId, User, UserId } from '@hrms/domain';
import type { EmployeeRow, SessionRow } from '@hrms/mock-data';
import type { MockDb } from '../db/mock-db';
import { personaKeyOf } from './views';

/** Where the demo session (never a token, just who is signed in) is kept. */
export const DEMO_SESSION_STORAGE_KEY = 'hrms.demo.session';

/**
 * The signed-in demo user, resolved from the DB on every read so role or employee changes
 * made during the demo apply immediately.
 */
export interface Actor {
  user: User;
  /** The linked employee row, `null` for users without one. */
  employee: EmployeeRow | null;
  roles: readonly Role[];
  permissions: readonly Permission[];
  personaKey: PersonaKey | null;
  sessionId: SessionId;
}

export interface StoredDemoSession {
  userId: UserId;
  sessionId: SessionId;
}

export interface ActorStore {
  /** The current actor, or `null` when signed out (or the user / session is gone). */
  current(): Actor | null;
  /** Sign `userId` in under `sessionId` and persist it. */
  signIn(session: StoredDemoSession): Promise<void>;
  /** Forget the session (memory + storage). Idempotent. */
  signOut(): Promise<void>;
  /** Re-read the persisted session (called once when the adapter starts). */
  restore(): Promise<void>;
  /** The raw stored session (even when it no longer resolves to an actor). */
  stored(): StoredDemoSession | null;
}

/** Demo sessions last 30 days (only shown on /profile → Security). */
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** The `sessions` row for a demo sign-in on this device. */
export function buildSessionRow(userId: UserId, sessionId: SessionId, now: Date): SessionRow {
  const at = now.toISOString();
  return {
    id: sessionId,
    userId,
    clientType: 'WEB',
    userAgent: null,
    ipAddress: null,
    createdAt: at,
    lastUsedAt: at,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
    revokedAt: null,
  };
}

function parseStored(raw: string | null): StoredDemoSession | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredDemoSession> | null;
    if (typeof value?.userId === 'string' && typeof value.sessionId === 'string') {
      return { userId: value.userId, sessionId: value.sessionId };
    }
  } catch {
    // corrupt: treat as signed out
  }
  return null;
}

export function createActorStore(db: MockDb, storage: StorageDriver): ActorStore {
  let session: StoredDemoSession | null = null;

  const resolve = (stored: StoredDemoSession): Actor | null => {
    const user = db.findById('users', stored.userId);
    if (user?.status !== 'ACTIVE') return null;
    const row = db.findById('sessions', stored.sessionId);
    if (row && (row.revokedAt !== null || row.userId !== user.id)) return null;
    const employee = user.employeeId ? (db.findById('employees', user.employeeId) ?? null) : null;
    return {
      user,
      employee,
      roles: user.roles,
      permissions: permissionsFor(user.roles),
      personaKey: personaKeyOf(user.id),
      sessionId: stored.sessionId,
    };
  };

  return {
    current: () => (session ? resolve(session) : null),
    stored: () => session,
    async signIn(next) {
      session = next;
      await storage.set(DEMO_SESSION_STORAGE_KEY, JSON.stringify(next));
    },
    async signOut() {
      session = null;
      await storage.remove(DEMO_SESSION_STORAGE_KEY);
    },
    async restore() {
      session = parseStored(await storage.get(DEMO_SESSION_STORAGE_KEY));
    },
  };
}
