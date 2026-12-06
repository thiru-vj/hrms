'use client';

import { useCan, useEmployee, useEmployeeLookups, useEmployees } from '@hrms/app-core';
import type { EmployeeListQuery, EmployeeSortField } from '@hrms/data-access';
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  asDepartmentId,
  asDesignationId,
} from '@hrms/domain';
import type { EmployeeId, EmployeeSummary } from '@hrms/domain';
import { Button } from '@hrms/ui-web';
import { Eye, Pencil, Plus, UserCheck, UserX, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { routes } from '@/lib/routes';
import {
  DataTable,
  EmptyState,
  FilterBar,
  FilterCombobox,
  FilterSelect,
  PageHeader,
  badgeColumn,
  createActionsColumn,
  createDataTableColumnHelper,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, textFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import {
  EMPLOYMENT_STATUS_ICON,
  EMPLOYMENT_STATUS_LABEL,
  EMPLOYMENT_STATUS_OPTIONS,
  EMPLOYMENT_STATUS_TONE,
  EMPLOYMENT_TYPE_LABEL,
  EMPLOYMENT_TYPE_OPTIONS,
  isWorkingStatus,
} from '../lib/labels';
import { EmployeeIdentity } from './EmployeeIdentity';
import { ActivateEmployeeDialog, DeactivateEmployeeDialog } from './LifecycleDialogs';

const SORT_FIELDS = [
  'employeeCode',
  'firstName',
  'lastName',
  'workEmail',
  'department',
  'designation',
  'employmentType',
  'employmentStatus',
  'dateOfJoining',
] as const satisfies readonly EmployeeSortField[];

const LIST_CONFIG = {
  defaultSort: [{ field: 'lastName', direction: 'asc' }],
  sortFields: SORT_FIELDS,
  filters: {
    departmentId: textFilter(),
    designationId: textFilter(),
    status: enumFilter(EMPLOYMENT_STATUSES),
    employmentType: enumFilter(EMPLOYMENT_TYPES),
  },
} satisfies ListQueryConfig<EmployeeSortField>;

const column = createDataTableColumnHelper<EmployeeSummary>();

const BASE_COLUMNS: DataTableColumnDef<EmployeeSummary>[] = [
  column.accessor((e) => e.lastName, {
    id: 'lastName',
    header: 'Name',
    enableHiding: false,
    meta: { label: 'Name' },
    cell: ({ row }) => <EmployeeIdentity employee={row.original} />,
  }),
  textColumn({ id: 'workEmail', header: 'Work email', accessor: (e) => e.workEmail }),
  textColumn({ id: 'department', header: 'Department', accessor: (e) => e.department?.name }),
  textColumn({ id: 'designation', header: 'Designation', accessor: (e) => e.designation?.title }),
  textColumn({
    id: 'manager',
    header: 'Manager',
    accessor: (e) => e.manager?.fullName,
    enableSorting: false,
  }),
  textColumn({
    id: 'employmentType',
    header: 'Type',
    accessor: (e) => EMPLOYMENT_TYPE_LABEL[e.employmentType],
  }),
  badgeColumn({
    id: 'employmentStatus',
    header: 'Status',
    accessor: (e) => e.employmentStatus,
    tone: EMPLOYMENT_STATUS_TONE,
    label: EMPLOYMENT_STATUS_LABEL,
    icon: EMPLOYMENT_STATUS_ICON,
  }),
  dateColumn({ id: 'dateOfJoining', header: 'Joined', accessor: (e) => e.dateOfJoining }),
];

type LifecycleAction = { kind: 'deactivate' | 'activate'; id: EmployeeId } | null;

/** Loads the employee (for its version) and opens the matching lifecycle dialog. */
function LifecycleDialog({
  action,
  onClose,
}: {
  action: NonNullable<LifecycleAction>;
  onClose: () => void;
}) {
  const { data } = useEmployee(action.id);
  if (!data) return null;
  const Dialog = action.kind === 'deactivate' ? DeactivateEmployeeDialog : ActivateEmployeeDialog;
  return (
    <Dialog
      employee={data}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    />
  );
}

/**
 * `/employees`: the directory. Admins see the organization, managers their direct reports
 * (the service enforces it; a hand-edited URL can't widen it). Search, filters, sorting and
 * paging live in the URL.
 */
export function EmployeesListPage() {
  const router = useRouter();
  const can = useCan();
  const canSeeOrg = can('employee:read:any');
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(LIST_CONFIG);
  const params: EmployeeListQuery = {
    ...query,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.departmentId ? { departmentId: asDepartmentId(filters.departmentId) } : {}),
    ...(filters.designationId ? { designationId: asDesignationId(filters.designationId) } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.employmentType ? { employmentType: filters.employmentType } : {}),
  };
  const result = useEmployees(params);
  const lookups = useEmployeeLookups();
  const [action, setAction] = useState<LifecycleAction>(null);

  const canUpdate = can('employee:update');
  const canDeactivate = can('employee:deactivate');
  const columns = useMemo(
    () => [
      ...BASE_COLUMNS,
      createActionsColumn<EmployeeSummary>(
        (e) => [
          {
            label: 'View',
            icon: Eye,
            onSelect: () => {
              router.push(routes.employees.detail(e.id));
            },
          },
          canUpdate && {
            label: 'Edit',
            icon: Pencil,
            onSelect: () => {
              router.push(routes.employees.edit(e.id));
            },
          },
          canDeactivate &&
            (isWorkingStatus(e.employmentStatus)
              ? {
                  label: 'Deactivate',
                  icon: UserX,
                  variant: 'destructive' as const,
                  separatorBefore: true,
                  onSelect: () => {
                    setAction({ kind: 'deactivate', id: e.id });
                  },
                }
              : null),
          canDeactivate && e.employmentStatus !== 'ACTIVE'
            ? {
                label: 'Reactivate',
                icon: UserCheck,
                separatorBefore: !isWorkingStatus(e.employmentStatus),
                onSelect: () => {
                  setAction({ kind: 'activate', id: e.id });
                },
              }
            : null,
        ],
        { rowLabel: (e) => e.fullName },
      ),
    ],
    [router, canUpdate, canDeactivate],
  );

  const departmentOptions = (lookups.data?.departments ?? []).map((d) => ({
    value: d.id,
    label: d.name,
    keywords: [d.code],
  }));
  const designationOptions = (lookups.data?.designations ?? []).map((d) => ({
    value: d.id,
    label: d.title,
    keywords: [d.code],
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description={
          canSeeOrg
            ? 'Everyone in the organization. Search, filter and open a profile.'
            : 'Your direct reports.'
        }
        actions={
          can('employee:create') ? (
            <Button asChild>
              <Link href={routes.employees.new}>
                <Plus aria-hidden />
                Add employee
              </Link>
            </Button>
          ) : null
        }
      />
      <FilterBar
        search={{
          value: filters.q,
          onChange: (q) => {
            setFilter('q', q);
          },
          placeholder: 'Search name, code or email',
        }}
        activeCount={activeFilterCount}
        onClear={reset}
      >
        <FilterCombobox
          label="Department"
          value={filters.departmentId}
          options={departmentOptions}
          onChange={(value) => {
            setFilter('departmentId', value);
          }}
        />
        <FilterCombobox
          label="Designation"
          value={filters.designationId}
          options={designationOptions}
          onChange={(value) => {
            setFilter('designationId', value);
          }}
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          options={EMPLOYMENT_STATUS_OPTIONS}
          onChange={(value) => {
            setFilter('status', value);
          }}
        />
        <FilterSelect
          label="Type"
          allLabel="All types"
          value={filters.employmentType}
          options={EMPLOYMENT_TYPE_OPTIONS}
          onChange={(value) => {
            setFilter('employmentType', value);
          }}
        />
      </FilterBar>
      <DataTable<EmployeeSummary, EmployeeSortField>
        label="Employees"
        data={result.data}
        columns={columns}
        query={query}
        onQueryChange={setQuery}
        getRowId={(e) => e.id}
        isLoading={result.isPending}
        isFetching={result.isFetching}
        error={result.error}
        onRetry={() => void result.refetch()}
        rowLabel={(e) => e.fullName}
        initialColumnVisibility={{ workEmail: false, manager: canSeeOrg }}
        stickyFirstColumn
        onRowClick={(e) => {
          router.push(routes.employees.detail(e.id));
        }}
        empty={
          activeFilterCount > 0 ? (
            <EmptyState
              size="sm"
              titleAs="p"
              title="No employees match these filters"
              description="Try a different search or clear the filters."
              action={
                <Button variant="outline" size="sm" onClick={reset}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              size="sm"
              titleAs="p"
              icon={Users}
              title={canSeeOrg ? 'No employees yet' : 'No direct reports'}
              description={
                canSeeOrg
                  ? 'Add the first employee to get started.'
                  : 'People who report to you will appear here.'
              }
            />
          )
        }
      />
      {action ? (
        <LifecycleDialog
          key={`${action.kind}-${action.id}`}
          action={action}
          onClose={() => {
            setAction(null);
          }}
        />
      ) : null}
    </div>
  );
}
