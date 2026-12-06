import type { AuditListQuery } from '@hrms/data-access';
import type { AuditLog, AuditLogId } from '@hrms/domain';
import { useAppQuery } from '../../query/hooks';
import { useAppCursorQuery } from '../notifications/cursor-query';
import type { AppCursorQueryResult } from '../notifications/cursor-query';
import { auditKeys } from './keys';

/** The audit trail (Admin), newest first; `fetchNextPage()` loads more. */
export function useAuditLogs(
  filters: Omit<AuditListQuery, 'cursor'> = {},
  options: { enabled?: boolean } = {},
): AppCursorQueryResult<AuditLog> {
  return useAppCursorQuery({
    queryKey: (mode) => auditKeys.feed(mode, filters),
    queryFn: (services, cursor) => services.audit.list({ ...filters, cursor }),
    ...(options.enabled !== undefined ? { enabled: options.enabled } : {}),
  });
}

/** One audit entry (detail sheet). */
export function useAuditLog(id: AuditLogId | null) {
  return useAppQuery({
    queryKey: (mode) => auditKeys.detail(mode, id ?? ''),
    queryFn: (services) => services.audit.get(id ?? ('' as AuditLogId)), // disabled while `id` is null
    enabled: id !== null,
  });
}

/** Everyone who appears as an actor (actor filter options). */
export function useAuditActors(options: { enabled?: boolean } = {}) {
  return useAppQuery({
    queryKey: (mode) => auditKeys.actors(mode),
    queryFn: (services) => services.audit.listActors(),
    staleTime: 5 * 60_000,
    ...(options.enabled !== undefined ? { enabled: options.enabled } : {}),
  });
}
