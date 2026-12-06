'use client';

import { useAllDepartments, useDepartments, usePermission } from '@hrms/app-core';
import type { DepartmentSortField } from '@hrms/data-access';
import type { Department } from '@hrms/domain';
import { Button } from '@hrms/ui-web';
import { Building2, ListTree, Pencil, Plus, Power, PowerOff, Table2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { routes } from '@/lib/routes';
import {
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
import { useViewParam } from '../hooks/useViewParam';
import { DepartmentFormDrawer } from './DepartmentFormDrawer';
import { DepartmentStatusDialog } from './DepartmentStatusDialog';
import { HierarchyTree } from './HierarchyTree';
import {
  RECORD_STATUS_ICON,
  RECORD_STATUS_LABEL,
  RECORD_STATUS_OPTIONS,
  RECORD_STATUS_TONE,
  RecordStatusBadge,
} from './RecordStatusBadge';
import { ViewToggle } from './ViewToggle';

const LIST_CONFIG = {
  defaultSort: [{ field: 'name', direction: 'asc' }],
  sortFields: ['code', 'name', 'memberCount', 'status'],
  filters: { status: enumFilter(['ACTIVE', 'INACTIVE']) },
} satisfies ListQueryConfig<DepartmentSortField>;

const VIEWS = ['table', 'tree'] as const;
const VIEW_OPTIONS = [
  { value: 'table', label: 'Table', icon: Table2 },
  { value: 'tree', label: 'Tree', icon: ListTree },
] as const;

const BASE_COLUMNS: DataTableColumnDef<Department>[] = [
  textColumn<Department>({
    id: 'name',
    header: 'Name',
    accessor: (d) => d.name,
    enableHiding: false,
    meta: { cellClassName: 'font-medium' },
  }),
  textColumn<Department>({ id: 'code', header: 'Code', accessor: (d) => d.code }),
  textColumn<Department>({
    id: 'parent',
    header: 'Parent',
    accessor: (d) => d.parent?.name,
    enableSorting: false,
  }),
  textColumn<Department>({
    id: 'head',
    header: 'Head',
    accessor: (d) => d.head?.fullName,
    enableSorting: false,
  }),
  textColumn<Department>({
    id: 'memberCount',
    header: 'Members',
    accessor: (d) => d.memberCount,
    meta: { align: 'right' },
  }),
  badgeColumn<Department, Department['status']>({
    id: 'status',
    header: 'Status',
    accessor: (d) => d.status,
    tone: RECORD_STATUS_TONE,
    label: RECORD_STATUS_LABEL,
    icon: RECORD_STATUS_ICON,
  }),
];

const byName = (a: Department, b: Department) => a.name.localeCompare(b.name);
const idOf = (d: Department) => d.id;
const parentOf = (d: Department) => d.parent?.id ?? null;

function DepartmentTreeView({ status }: { status: Department['status'] | undefined }) {
  const query = useAllDepartments();
  return (
    <QueryBoundary
      query={query}
      isEmpty={(rows) => rows.length === 0}
      empty={<EmptyState icon={Building2} title="No departments yet" bordered />}
    >
      {(rows) => {
        const shown = status ? rows.filter((d) => d.status === status) : rows;
        if (shown.length === 0) {
          return <EmptyState icon={Building2} title="No departments match" bordered />;
        }
        return (
          <div className="border-border bg-surface rounded-lg border p-2">
            <HierarchyTree
              label="Department hierarchy"
              items={shown}
              idOf={idOf}
              parentOf={parentOf}
              compare={byName}
              renderItem={(d) => (
                <div className="min-w-0">
                  <Link
                    href={routes.departments.detail(d.id)}
                    className="text-foreground focus-visible:ring-ring rounded-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {d.name}
                  </Link>
                  <span className="text-muted-foreground ml-2 text-xs">{d.code}</span>
                  {d.head ? (
                    <p className="text-muted-foreground truncate text-xs">
                      Head: {d.head.fullName}
                    </p>
                  ) : null}
                </div>
              )}
              renderMeta={(d) => (
                <>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {d.memberCount} {d.memberCount === 1 ? 'member' : 'members'}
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

/** `/departments`: table (paged, sorted, filtered in the URL) or hierarchy tree. */
export function DepartmentsPage() {
  const router = useRouter();
  const canManage = usePermission('department:manage');
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(LIST_CONFIG);
  const [view, setView] = useViewParam(VIEWS);
  const [editing, setEditing] = useState<Department | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<Department | null>(null);

  const list = useDepartments({
    ...query,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  });

  const columns = useMemo<DataTableColumnDef<Department>[]>(
    () =>
      canManage
        ? [
            ...BASE_COLUMNS,
            createActionsColumn<Department>(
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
              { rowLabel: (d) => d.name },
            ),
          ]
        : BASE_COLUMNS,
    [canManage],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="How the organization is grouped, who leads each department and who is in it."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus aria-hidden />
              New department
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
                placeholder: 'Search name, code or head',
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
        <DepartmentTreeView status={filters.status} />
      ) : (
        <DataTable<Department, DepartmentSortField>
          label="Departments"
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
          onRowClick={(d) => {
            router.push(routes.departments.detail(d.id));
          }}
          empty={
            activeFilterCount > 0 ? undefined : (
              <EmptyState
                icon={Building2}
                size="sm"
                titleAs="p"
                title="No departments yet"
                description={
                  canManage ? 'Create the first department to group employees.' : undefined
                }
              />
            )
          }
        />
      )}
      {canManage ? (
        <>
          <DepartmentFormDrawer open={formOpen} onOpenChange={setFormOpen} department={editing} />
          <DepartmentStatusDialog
            department={statusTarget}
            onClose={() => {
              setStatusTarget(null);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
