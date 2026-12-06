import type { AuditListQuery, AuditService } from '@hrms/data-access';
import type { ActorRef, AuditLog, AuditLogId, UserId } from '@hrms/domain';
import { instantToZonedDate, isIsoDate } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { cursorPaginate, eq, filterItems } from '../engine/query';
import { newestFirst } from './notifications.mock';

function checkDate(field: 'from' | 'to', value: string | undefined): void {
  if (value !== undefined && !isIsoDate(value)) {
    throw mockErrors.validation(field, 'Use a date in the format YYYY-MM-DD.');
  }
}

/**
 * `audit` in demo mode (B26): the organization's audit trail, Admin only (`audit:read`).
 * Newest first, cursor-paged. `from` / `to` are calendar dates in the organization zone.
 * Actor names are resolved from the current people data (the stored name is the fallback).
 */
export function createAuditService(ctx: MockContext): AuditService {
  const nameOf = (actor: ActorRef): string => {
    const employee = actor.employeeId ? ctx.db.findById('employees', actor.employeeId) : null;
    if (employee) return employee.fullName;
    return ctx.db.findById('users', actor.userId)?.displayName ?? actor.name;
  };

  const view = (log: AuditLog): AuditLog => ({
    ...log,
    actor: log.actor ? { ...log.actor, name: nameOf(log.actor) } : null,
    changes: log.changes.map((c) => ({ ...c })),
  });

  return {
    list(query: AuditListQuery) {
      ctx.requirePermission('audit:read');
      checkDate('from', query.from);
      checkDate('to', query.to);
      if (query.from && query.to && query.from > query.to) {
        throw mockErrors.validation('to', 'The end date must be on or after the start date.');
      }
      const zone = ctx.clock.timeZone;
      const entityId = query.entityId?.trim() ? query.entityId.trim() : undefined;
      const rows = filterItems(ctx.db.get('auditLogs'), {
        filters: [
          eq((a) => a.entityType, query.entityType),
          eq((a) => a.entityId, entityId),
          eq((a) => a.actor?.userId, query.actorId),
          eq((a) => a.action, query.action),
          query.from || query.to
            ? (a) => {
                const day = instantToZonedDate(a.occurredAt, zone);
                return (!query.from || day >= query.from) && (!query.to || day <= query.to);
              }
            : null,
        ],
      });
      const page = cursorPaginate(
        newestFirst(rows, (a) => a.occurredAt),
        query,
      );
      return Promise.resolve({ items: page.items.map(view), nextCursor: page.nextCursor });
    },

    get(id: AuditLogId) {
      ctx.requirePermission('audit:read');
      return Promise.resolve(view(ctx.db.getById('auditLogs', id)));
    },

    listActors() {
      ctx.requirePermission('audit:read');
      const actors = new Map<UserId, ActorRef>();
      for (const log of ctx.db.get('auditLogs')) {
        if (log.actor && !actors.has(log.actor.userId)) {
          actors.set(log.actor.userId, { ...log.actor, name: nameOf(log.actor) });
        }
      }
      return Promise.resolve(
        [...actors.values()].sort((a, b) => a.name.localeCompare(b.name, 'en')),
      );
    },
  };
}
