import type { ActorType, AuditAction, AuditEntityType, Channel } from '../enums/system';
import type { AuditLogId, IsoInstant } from '../ids';
import type { ActorRef, JsonValue } from './common';

/** One changed field. Sensitive values are masked (`"***"`) by the writer. */
export interface AuditChange {
  field: string;
  /** `null` when the field did not exist before (create). */
  before: JsonValue;
  /** `null` when the field no longer exists (delete). */
  after: JsonValue;
}

export interface AuditLog {
  id: AuditLogId;
  occurredAt: IsoInstant;
  actor: ActorRef | null;
  actorType: ActorType;
  channel: Channel;
  clientId: string | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  /** Human label of the entity at the time (e.g. "EMP-00042 · Jordan Lee"). */
  entityLabel: string | null;
  changes: AuditChange[];
  /** Admin override of a manager approval step (doc 07 §3). */
  override: boolean;
  correlationId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}
