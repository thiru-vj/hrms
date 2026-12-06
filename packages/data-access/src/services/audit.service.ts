import type {
  ActorRef,
  AuditAction,
  AuditEntityType,
  AuditLog,
  AuditLogId,
  IsoDate,
  UserId,
} from '@hrms/domain';
import type { CursorQuery } from '../common/list-query';
import type { CursorPage } from '../common/page';

/** `GET /audit-logs?entityType&entityId&actorId&from&to&cursor`, newest first. */
export interface AuditListQuery extends CursorQuery {
  entityType?: AuditEntityType;
  entityId?: string;
  actorId?: UserId;
  action?: AuditAction;
  /** Inclusive dates in the viewer's zone. */
  from?: IsoDate;
  to?: IsoDate;
}

/** Audit trail (`audit:read`). Read-only. */
export interface AuditService {
  list(query: AuditListQuery): Promise<CursorPage<AuditLog>>;
  get(id: AuditLogId): Promise<AuditLog>;
  /**
   * Everyone who appears as an actor in the trail, sorted by name (feeds the actor
   * filter). `GET /audit-logs/actors`.
   */
  listActors(): Promise<ActorRef[]>;
}
