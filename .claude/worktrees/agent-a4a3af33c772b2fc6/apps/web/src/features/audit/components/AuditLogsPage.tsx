'use client';

import { useAuditActors, useAuditLogs } from '@hrms/app-core';
import type { AuditListQuery } from '@hrms/data-access';
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES, type AuditLog, type UserId } from '@hrms/domain';
import {
  Badge,
  Button,
  Spinner,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@hrms/ui-web';
import { formatDateTime } from '@hrms/shared-utils';
import { ChevronRight, ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useViewerTimeZone } from '@/features/notifications';
import {
  EmptyState,
  ErrorState,
  FilterBar,
  FilterCombobox,
  FilterDateRange,
  FilterSelect,
  LoadingState,
  PageHeader,
  SearchInput,
} from '@/shared/components';
import { enumFilter, textFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import {
  ACTION_OPTIONS,
  ENTITY_TYPE_OPTIONS,
  actionLabel,
  actionTone,
  channelLabel,
  entityTypeLabel,
} from '../lib/labels';
import { AuditDetailSheet } from './AuditDetailSheet';

/** Entries per "Load more". */
export const AUDIT_PAGE_SIZE = 50;

const LIST_CONFIG = {
  filters: {
    entityType: enumFilter(AUDIT_ENTITY_TYPES),
    entityId: textFilter(),
    actorId: textFilter(),
    action: enumFilter(AUDIT_ACTIONS),
    from: textFilter(),
    to: textFilter(),
  },
} satisfies ListQueryConfig;

/** `/audit-logs` (Admin): the filterable audit trail with a before / after diff per entry. */
export function AuditLogsPage() {
  const { filters, setFilter, setFilters, activeFilterCount, reset } =
    useListQueryState(LIST_CONFIG);
  const timeZone = useViewerTimeZone();
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const query = useMemo((): Omit<AuditListQuery, 'cursor'> => {
    const q: Omit<AuditListQuery, 'cursor'> = { limit: AUDIT_PAGE_SIZE };
    if (filters.entityType) q.entityType = filters.entityType;
    if (filters.entityId) q.entityId = filters.entityId;
    if (filters.actorId) q.actorId = filters.actorId as UserId;
    if (filters.action) q.action = filters.action;
    if (filters.from) q.from = filters.from;
    if (filters.to) q.to = filters.to;
    return q;
  }, [filters]);

  const logs = useAuditLogs(query);
  const actors = useAuditActors();
  const actorOptions = useMemo(
    () => (actors.data ?? []).map((a) => ({ value: a.userId, label: a.name })),
    [actors.data],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        description="Every change made in the workspace: who did what, when, and what changed."
      />

      <FilterBar activeCount={activeFilterCount} onClear={reset}>
        <FilterSelect
          label="Record type"
          allLabel="All record types"
          value={filters.entityType}
          options={ENTITY_TYPE_OPTIONS}
          onChange={(value) => {
            setFilter('entityType', value);
          }}
        />
        <SearchInput
          placeholder="Record ID"
          value={filters.entityId ?? ''}
          onChange={(value) => {
            setFilter('entityId', value);
          }}
          className="sm:w-44"
        />
        <FilterCombobox
          label="Actor"
          searchPlaceholder="Search people"
          value={filters.actorId}
          options={actorOptions}
          onChange={(value) => {
            setFilter('actorId', value);
          }}
        />
        <FilterSelect
          label="Action"
          allLabel="All actions"
          value={filters.action}
          options={ACTION_OPTIONS}
          onChange={(value) => {
            setFilter('action', value);
          }}
        />
        <FilterDateRange
          label="Date range"
          value={{ from: filters.from, to: filters.to }}
          onChange={(range) => {
            setFilters({ from: range.from, to: range.to ?? range.from });
          }}
        />
      </FilterBar>

      <AuditTable
        logs={logs}
        timeZone={timeZone}
        hasFilters={activeFilterCount > 0}
        onClearFilters={reset}
        onSelect={setSelected}
      />

      <AuditDetailSheet
        log={selected}
        timeZone={timeZone}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        onShowEntityHistory={(log) => {
          setSelected(null);
          setFilters({
            entityType: log.entityType,
            entityId: log.entityId,
            actorId: null,
            action: null,
            from: null,
            to: null,
          });
        }}
      />
    </div>
  );
}

function AuditTable({
  logs,
  timeZone,
  hasFilters,
  onClearFilters,
  onSelect,
}: {
  logs: ReturnType<typeof useAuditLogs>;
  timeZone: string;
  hasFilters: boolean;
  onClearFilters: () => void;
  onSelect: (log: AuditLog) => void;
}) {
  const items = logs.items;

  if (items === undefined) {
    if (logs.error) {
      return <ErrorState error={logs.error} onRetry={() => void logs.refetch()} />;
    }
    return <LoadingState label="Loading audit logs" lines={8} />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ScrollText}
        bordered
        title={hasFilters ? 'No entries match these filters' : 'No audit entries yet'}
        description={
          hasFilters
            ? 'Try another record type, actor or date range.'
            : 'Changes made in the workspace will be recorded here.'
        }
        action={
          hasFilters ? (
            <Button variant="outline" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="border-border bg-surface overflow-hidden rounded-lg border">
        <Table aria-label="Audit log entries">
          <TableCaption className="sr-only">
            Audit log entries, newest first. Select an entry to see its changes.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Record</TableHead>
              <TableHead className="text-right">Changes</TableHead>
              <TableHead>
                <span className="sr-only">Details</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((log) => (
              <TableRow
                key={log.id}
                className="cursor-pointer"
                onClick={() => {
                  onSelect(log);
                }}
              >
                <TableCell className="whitespace-nowrap">
                  <time dateTime={log.occurredAt}>
                    {formatDateTime(log.occurredAt, { timeZone })}
                  </time>
                </TableCell>
                <TableCell>
                  {log.actor ? (
                    <span className="text-foreground">{log.actor.name}</span>
                  ) : (
                    <span className="text-muted-foreground">System</span>
                  )}
                  <span className="text-muted-foreground block text-xs">
                    {channelLabel(log.channel)}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge tone={actionTone(log.action)}>{actionLabel(log.action)}</Badge>
                  {log.override ? (
                    <Badge tone="warning" className="ml-1">
                      Override
                    </Badge>
                  ) : null}
                </TableCell>
                <TableCell className="max-w-72">
                  <span className="text-foreground block truncate">
                    {log.entityLabel ?? log.entityId}
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    {entityTypeLabel(log.entityType)}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground text-right tabular-nums">
                  {log.changes.length === 0
                    ? '—'
                    : `${log.changes.length} field${log.changes.length === 1 ? '' : 's'}`}
                </TableCell>
                <TableCell className="w-0 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`View details: ${actionLabel(log.action)}, ${log.entityLabel ?? log.entityId}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(log);
                    }}
                  >
                    View
                    <ChevronRight aria-hidden />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {logs.error ? (
        <ErrorState size="sm" error={logs.error} onRetry={() => void logs.fetchNextPage()} />
      ) : null}
      <div className="text-muted-foreground flex flex-col items-center gap-2 text-sm">
        <span>
          Showing {items.length} entr{items.length === 1 ? 'y' : 'ies'}
          {logs.hasNextPage ? '' : ' (all loaded)'}
        </span>
        {logs.hasNextPage ? (
          <Button
            variant="outline"
            disabled={logs.isFetchingNextPage}
            aria-busy={logs.isFetchingNextPage || undefined}
            onClick={() => void logs.fetchNextPage()}
          >
            {logs.isFetchingNextPage ? <Spinner size="sm" label="Loading" /> : null}
            Load more
          </Button>
        ) : null}
      </div>
    </div>
  );
}
