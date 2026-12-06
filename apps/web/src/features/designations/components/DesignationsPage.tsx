'use client';

import {
  useActivateDesignation,
  useAllDesignations,
  useDeactivateDesignation,
  useDesignations,
  usePermission,
} from '@hrms/app-core';
import type { DesignationSortField } from '@hrms/data-access';
import type { Designation } from '@hrms/domain';
import { Badge, Button, toast } from '@hrms/ui-web';
import { BriefcaseBusiness, ListTree, Pencil, Plus, Power, PowerOff, Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  HierarchyTree,
  RECORD_STATUS_ICON,
  RECORD_STATUS_LABEL,
  RECORD_STATUS_OPTIONS,
  RECORD_STATUS_TONE,
  RecordStatusBadge,
  ViewToggle,
  useViewParam,
} from '@/features/departments';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  PageHeader,
  QueryBoundary,
  badgeColumn,
  createActionsColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import { DesignationFormDrawer } from './DesignationFormDrawer';

const LIST_CONFIG = {
  defaultSort: [
    { field: 'level', direction: 'desc' },
    { field: 'title', direction: 'asc' },
  ],
  sortFields: ['code', 'title', 'level', 'employeeCount', 'status'],
  filters: { status: enumFilter(['ACTIVE', 'INACTIVE']) },
} satisfies ListQueryConfig<DesignationSortField>;

const VIEWS = ['table', 'tree'] as const;
const VIEW_OPTIONS = [
  { value: 'table', label: 'Table', icon: Table2 },
  { value: 'tree', label: 'Hierarchy', icon: ListTree },
] as const;

const BASE_COLUMNS: DataTableColumnDef<Designation>[] = [
  textColumn<Designation>({
    id: 'title',
    header: 'Title',
    accessor: (d) => d.title,
    enableHiding: false,
    meta: { cellClassName: 'font-medium' },
  }),
  textColumn<Designation>({ id: 'code', header: 'Code', accessor: (d) => d.code }),
  textColumn<Designation>({
    id: 'level',
    header: 'Level',
    accessor: (d) => d.level,
    meta: { align: 'right' },
  }),
  textColumn<Designation>({
    id: 'parent',
    header: 'Reports into',
    accessor: (d) => d.parent?.title,
    enableSorting: false,
  }),
  textColumn<Designation>({
    id: 'employeeCount',
    header: 'Employees',
    accessor: (d) => d.employeeCount,
    meta: { align: 'right' },
  }),
  badgeColumn<Designation, Designation['status']>({
    id: 'status',
    header: 'Status',
    accessor: (d) => d.status,
    tone: RECORD_STATUS_TONE,
    label: RECORD_STATUS_LABEL,
    icon: RECORD_STATUS_ICON,
  }),
];

const bySeniority = (a: Designation, b: Designation) =>
  b.level - a.level || a.title.localeCompare(b.title);
const idOf = (d: Designation) => d.id;
const parentOf = (d: Designation) => d.parent?.id ?? null;

function DesignationTreeView({ status }: { status: Designation['status'] | undefined }) {
  const query = useAllDesignations();
  return (
    <QueryBoundary
      query={query}
      isEmpty={(rows) => rows.length === 0}
      empty={<EmptyState icon={BriefcaseBusiness} title="No designations yet" bordered />}
    >
      {(rows) => {
        const shown = status ? rows.filter((d) => d.status === status) : rows;
        if (shown.length === 0) {
          return <EmptyState icon={BriefcaseBusiness} title="No designations match" bordered />;
        }
        return (
          <div className="border-border bg-surface rounded-lg border p-2">
            <HierarchyTree
              label="Designation hierarchy"
              items={shown}
              idOf={idOf}
              parentOf={parentOf}
              compare={bySeniority}
              renderItem={(d) => (
                <div className="min-w-0">
                  <span className="text-foreground font-medium">{d.title}</span>
                  <span className="text-muted-foreground ml-2 text-xs">{d.code}</span>
                </div>
              )}
              renderMeta={(d) => (
                <>
                  <Badge tone="primary">Level {d.level}</Badge>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {d.employeeCount} {d.employeeCount === 1 ? 'employee' : 'employees'}
                  </span>
                  {d.status === 'INACTIVE' ? <RecordStatusBadge status={d.status} /> : null}
                </>
              )}
            />
          </div>
        );
      }}
    </QueryBoundary>
  );
}

/** `/designations`: job titles with levels, as a table or a hierarchy tree. */
export function DesignationsPage() {
  const canManage = usePermission('designation:manage');
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(LIST_CONFIG);
  const [view, setView] = useViewParam(VIEWS);
  const [editing, setEditing] = useState<Designation | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<Designation | null>(null);
  const [shownTarget, setShownTarget] = useState<Designation | null>(null);
  if (statusTarget !== null && statusTarget !== shownTarget) setShownTarget(statusTarget);
  const deactivate = useDeactivateDesignation();
  const activate = useActivateDesignation();

  const list = useDesignations({
    ...query,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  });

  const columns = useMemo<DataTableColumnDef<Designation>[]>(
    () =>
      canManage
        ? [
            ...BASE_COLUMNS,
            createActionsColumn<Designation>(
              (d) => [
                {
                  label: 'Edit',
                  icon: Pencil,
                  onSelect: () => {
                    setEditing(d);
                    setFormOpen(true);
                  },
                },
                {
                  label: d.status === 'ACTIVE' ? 'Deactivate' : 'Activate',
                  icon: d.status === 'ACTIVE' ? PowerOff : Power,
                  variant: d.status === 'ACTIVE' ? 'destructive' : 'default',
                  separatorBefore: true,
                  onSelect: () => {
                    setStatusTarget(d);
                  },
                },
              ],
              { rowLabel: (d) => d.title },
            ),
          ]
        : BASE_COLUMNS,
    [canManage],
  );

  const deactivating = shownTarget?.status === 'ACTIVE';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Designations"
        description="Job titles, their seniority level and who reports into whom."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus aria-hidden />
              New designation
            </Button>
          ) : null
        }
      />
      <FilterBar
        {...(view === 'table'
          ? {
              search: {
                value: filters.q,
                onChange: (q: string) => {
                  setFilter('q', q);
                },
                placeholder: 'Search title or code',
              },
            }
          : {})}
        activeCount={activeFilterCount}
        onClear={reset}
        actions={<ViewToggle label="View" value={view} options={VIEW_OPTIONS} onChange={setView} />}
      >
        <FilterSelect
          label="Status"
          value={filters.status}
          options={RECORD_STATUS_OPTIONS}
          onChange={(status) => {
            setFilter('status', status);
          }}
        />
      </FilterBar>
      {view === 'tree' ? (
        <DesignationTreeView status={filters.status} />
      ) : (
        <DataTable<Designation, DesignationSortField>
          label="Designations"
          data={list.data}
          columns={columns}
          query={query}
          onQueryChange={setQuery}
          getRowId={(d) => d.id}
          isLoading={list.isPending}
          isFetching={list.isFetching}
          error={list.error}
          onRetry={() => {
            void list.refetch();
          }}
          empty={
            activeFilterCount > 0 ? undefined : (
              <EmptyState
                icon={BriefcaseBusiness}
                size="sm"
                titleAs="p"
                title="No designations yet"
              />
            )
          }
        />
      )}
      {canManage ? (
        <>
          <DesignationFormDrawer open={formOpen} onOpenChange={setFormOpen} designation={editing} />
          <ConfirmDialog
            open={statusTarget !== null}
            onOpenChange={(open) => {
              if (!open) setStatusTarget(null);
            }}
            title={`${deactivating ? 'Deactivate' : 'Activate'} ${shownTarget?.title ?? ''}?`}
            description={
              deactivating
                ? 'Inactive designations stay on record but can no longer be picked. Employees holding it and designations reporting into it must move first.'
                : 'The designation can be picked again.'
            }
            confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
            variant={deactivating ? 'destructive' : 'default'}
            onConfirm={async () => {
              if (!shownTarget) return;
              const variables = { id: shownTarget.id, input: { version: shownTarget.version } };
              if (deactivating) await deactivate.mutateAsync(variables);
              else await activate.mutateAsync(variables);
              toast.success(`${shownTarget.title} ${deactivating ? 'deactivated' : 'activated'}`);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
