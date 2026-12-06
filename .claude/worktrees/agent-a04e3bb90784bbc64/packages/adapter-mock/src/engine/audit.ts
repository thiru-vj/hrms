import type {
  AuditAction,
  AuditChange,
  AuditEntityType,
  AuditLog,
  AuditLogId,
  JsonValue,
} from '@hrms/domain';
import type { MockContext } from '../context';

/** Keys whose values never reach the audit log in clear text. */
const SENSITIVE_KEY = /password|secret|token|otp|ssn|^pin$/i;
/** Bookkeeping fields that are not meaningful changes. */
const IGNORED_KEYS = new Set(['version', 'updatedAt', 'createdAt']);
export const MASK = '***';

export interface AuditEntry {
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  /** Human label at the time, e.g. `EMP-00042 · Jordan Lee`. */
  entityLabel?: string | null;
  /** Entity before the change (omit on create). Diffed with `after` into `changes`. */
  before?: object | null;
  /** Entity after the change (omit on delete). */
  after?: object | null;
  /** Explicit changes; used instead of the before/after diff when given. */
  changes?: readonly AuditChange[];
  /** Admin override of a manager approval step. */
  override?: boolean;
  /** Share one id across the entries of one operation (default: a new one). */
  correlationId?: string;
}

function toJson(value: unknown): JsonValue {
  if (value === undefined) return null;
  return JSON.parse(JSON.stringify(value)) as JsonValue;
}

/** Replace the values of sensitive keys (at any depth) with {@link MASK}. */
export function maskSensitive(value: JsonValue, key = ''): JsonValue {
  if (key !== '' && SENSITIVE_KEY.test(key)) return value === null ? null : MASK;
  if (Array.isArray(value)) return value.map((v) => maskSensitive(v));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, maskSensitive(v, k)]));
  }
  return value;
}

/** Field-level diff of two snapshots (top-level keys; nested objects compared as JSON). */
export function diffChanges(before: object | null, after: object | null): AuditChange[] {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) => !IGNORED_KEYS.has(k),
  );
  const changes: AuditChange[] = [];
  for (const field of keys) {
    const was = toJson(b[field]);
    const now = toJson(a[field]);
    if (JSON.stringify(was) !== JSON.stringify(now))
      changes.push({ field, before: was, after: now });
  }
  return changes;
}

/**
 * Append an `AuditLog` row for the current actor (channel `WEB`, sensitive keys masked).
 * Call it inside the same `ctx.db.transaction` as the change it describes.
 */
export function recordAudit(ctx: MockContext, entry: AuditEntry): AuditLog {
  const actor = ctx.actor();
  const changes = (entry.changes ?? diffChanges(entry.before ?? null, entry.after ?? null)).map(
    (c) => ({
      field: c.field,
      before: maskSensitive(c.before, c.field),
      after: maskSensitive(c.after, c.field),
    }),
  );
  const log: AuditLog = {
    id: ctx.ids.next('aud') as AuditLogId,
    occurredAt: ctx.clock.nowIso(),
    actor: actor
      ? {
          userId: actor.user.id,
          employeeId: actor.employee?.id ?? null,
          name: actor.employee?.fullName ?? actor.user.displayName,
        }
      : null,
    actorType: actor ? 'USER' : 'SYSTEM',
    channel: 'WEB',
    clientId: null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    entityLabel: entry.entityLabel ?? null,
    changes,
    override: entry.override ?? false,
    correlationId: entry.correlationId ?? ctx.ids.correlationId(),
    ipAddress: null,
    userAgent: null,
  };
  return ctx.db.insert('auditLogs', log);
}
