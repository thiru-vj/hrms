'use client';

import {
  useAllDepartments,
  useAssignDepartmentHead,
  useDepartment,
  useDepartmentMembers,
  usePermission,
} from '@hrms/app-core';
import type { EmployeeSortField } from '@hrms/data-access';
import type {
  Department,
  DepartmentId,
  EmployeeId,
  EmployeeSummary,
  EmploymentStatus,
} from '@hrms/domain';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  toast,
  type BadgeTone,
} from '@hrms/ui-web';
import { ArrowLeft, Pencil, Power, PowerOff, UserRoundCog, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, type ReactNode } from 'react';
import { routes } from '@/lib/routes';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  PageHeader,
  QueryBoundary,
  badgeColumn,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import { DepartmentFormDrawer } from './DepartmentFormDrawer';
import { DepartmentStatusDialog } from './DepartmentStatusDialog';
import { HeadPicker } from './HeadPicker';
import { RecordStatusBadge } from './RecordStatusBadge';

const MEMBER_STATUSES = ['ACTIVE', 'ON_NOTICE', 'INACTIVE', 'TERMINATED'] as const;

const MEMBER_LIST_CONFIG = {
  defaultSort: [{ field: 'firstName', direction: 'asc' }],
  sortFields: [
    'employeeCode',
    'firstName',
    'lastName',
    'designation',
    'dateOfJoining',
    'employmentStatus',
  ] as readonly EmployeeSortField[],
  filters: { status: enumFilter(MEMBER_STATUSES) },
} satisfies ListQueryConfig<EmployeeSortField>;

const EMPLOYMENT_LABEL: Readonly<Record<EmploymentStatus, string>> = {
  ACTIVE: 'Active',
  ON_NOTICE: 'On notice',
  INACTIVE: 'Inactive',
  TERMINATED: 'Terminated',
};
const EMPLOYMENT_TONE: Readonly<Record<EmploymentStatus, BadgeTone>> = {
  ACTIVE: 'success',
  ON_NOTICE: 'warning',
  INACTIVE: 'muted',
  TERMINATED: 'danger',
};
const MEMBER_STATUS_OPTIONS = MEMBER_STATUSES.map((value) => ({
  value,
  label: EMPLOYMENT_LABEL[value],
}));

const MEMBER_COLUMNS: DataTableColumnDef<EmployeeSummary>[] = [
  textColumn<EmployeeSummary>({
    id: 'firstName',
    header: 'Name',
    accessor: (e) => e.fullName,
    enableHiding: false,
    meta: { cellClassName: 'font-medium' },
  }),
  textColumn<EmployeeSummary>({
    id: 'employeeCode',
    header: 'Code',
    accessor: (e) => e.employeeCode,
  }),
  textColumn<EmployeeSummary>({
    id: 'designation',
    header: 'Designation',
    accessor: (e) => e.designation?.title,
  }),
  textColumn<EmployeeSummary>({
    id: 'workEmail',
    header: 'Email',
    accessor: (e) => e.workEmail,
    enableSorting: false,
  }),
  dateColumn<EmployeeSummary>({
    id: 'dateOfJoining',
    header: 'Joined',
    accessor: (e) => e.dateOfJoining,
  }),
  badgeColumn<EmployeeSummary, EmploymentStatus>({
    id: 'employmentStatus',
    header: 'Status',
    accessor: (e) => e.employmentStatus,
    tone: EMPLOYMENT_TONE,
    label: EMPLOYMENT_LABEL,
  }),
];

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</dt>
      <dd className="text-foreground text-sm">{children}</dd>
    </div>
  );
}

function Members({ department }: { department: Department }) {
  const router = useRouter();
  const canOpenEmployees = usePermission('employee:read:any');
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(MEMBER_LIST_CONFIG);
  const members = useDepartmentMembers(department.id, {
    ...query,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  });

  return (
    <section aria-labelledby="members-heading" className="space-y-4">
      <h2 id="members-heading" className="text-foreground text-lg font-semibold">
        Members
      </h2>
      <FilterBar
        search={{
          value: filters.q,
          onChange: (q) => {
            setFilter('q', q);
          },
          placeholder: 'Search members',
        }}
        activeCount={activeFilterCount}
        onClear={reset}
      >
        <FilterSelect
          label="Status"
          value={filters.status}
          options={MEMBER_STATUS_OPTIONS}
          onChange={(status) => {
            setFilter('status', status);
          }}
        />
      </FilterBar>
      <DataTable<EmployeeSummary, EmployeeSortField>
        label={`Members of ${department.name}`}
        data={members.data}
        columns={MEMBER_COLUMNS}
        query={query}
        onQueryChange={setQuery}
        getRowId={(e) => e.id}
        isLoading={members.isPending}
        isFetching={members.isFetching}
        error={members.error}
        onRetry={() => {
          void members.refetch();
        }}
        initialColumnVisibility={{ workEmail: false }}
        {...(canOpenEmployees
          ? {
              onRowClick: (e: EmployeeSummary) => {
                router.push(routes.employees.detail(e.id));
              },
            }
          : {})}
        empty={
          activeFilterCount > 0 ? undefined : (
            <EmptyState
              icon={Users}
              size="sm"
              titleAs="p"
              title="No members yet"
              description="Employees appear here once they are assigned to this department."
            />
          )
        }
      />
    </section>
  );
}

function ChangeHeadDialog({
  department,
  open,
  onOpenChange,
}: {
  department: Department;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const assignHead = useAssignDepartmentHead();
  const [headId, setHeadId] = useState<string | null>(department.head?.id ?? null);
  const pickerId = useId();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (next) setHeadId(department.head?.id ?? null);
        onOpenChange(next);
      }}
      title="Change department head"
      description={`Pick an active employee to lead ${department.name}, or clear the choice to leave it without a head.`}
      confirmLabel="Save head"
      onConfirm={async () => {
        const saved = await assignHead.mutateAsync({
          id: department.id,
          input: { headEmployeeId: headId as EmployeeId | null, version: department.version },
        });
        toast.success(
          saved.head ? `${saved.head.fullName} now leads ${saved.name}` : 'Head removed',
        );
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={pickerId}>Head</Label>
        <HeadPicker
          id={pickerId}
          value={headId}
          onChange={setHeadId}
          current={department.head}
          className="w-full"
        />
      </div>
    </ConfirmDialog>
  );
}

function DepartmentView({ department }: { department: Department }) {
  const canManage = usePermission('department:manage');
  const all = useAllDepartments();
  const [formOpen, setFormOpen] = useState(false);
  const [headOpen, setHeadOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<Department | null>(null);
  const children = (all.data ?? []).filter((d) => d.parent?.id === department.id);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={routes.departments.list}>
          <ArrowLeft aria-hidden />
          Departments
        </Link>
      </Button>
      <PageHeader
        title={department.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{department.code}</span>
            <RecordStatusBadge status={department.status} />
          </span>
        }
        actions={
          canManage ? (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setHeadOpen(true);
                }}
              >
                <UserRoundCog aria-hidden />
                Change head
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setFormOpen(true);
                }}
              >
                <Pencil aria-hidden />
                Edit
              </Button>
              <Button
                variant={department.status === 'ACTIVE' ? 'destructive' : 'outline'}
                onClick={() => {
                  setStatusTarget(department);
                }}
              >
                {department.status === 'ACTIVE' ? <PowerOff aria-hidden /> : <Power aria-hidden />}
                {department.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
              </Button>
            </>
          ) : null
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Fact label="Head">{department.head?.fullName ?? 'No head assigned'}</Fact>
            <Fact label="Parent department">
              {department.parent ? (
                <Link
                  href={routes.departments.detail(department.parent.id)}
                  className="text-primary hover:underline"
                >
                  {department.parent.name}
                </Link>
              ) : (
                'None (top level)'
              )}
            </Fact>
            <Fact label="Active members">{department.memberCount}</Fact>
            <Fact label="Sub-departments">
              {children.length === 0 ? (
                'None'
              ) : (
                <ul className="space-y-0.5">
                  {children.map((child) => (
                    <li key={child.id}>
                      <Link
                        href={routes.departments.detail(child.id)}
                        className="text-primary hover:underline"
                      >
                        {child.name}
                      </Link>
                      {child.status === 'INACTIVE' ? (
                        <span className="text-muted-foreground"> (inactive)</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Fact>
            {department.description ? (
              <div className="sm:col-span-2 lg:col-span-4">
                <Fact label="Description">{department.description}</Fact>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>
      <Members department={department} />
      {canManage ? (
        <>
          <DepartmentFormDrawer
            open={formOpen}
            onOpenChange={setFormOpen}
            department={department}
          />
          <ChangeHeadDialog department={department} open={headOpen} onOpenChange={setHeadOpen} />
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

/** `/departments/[id]`: overview, head, sub-departments and the member list. */
export function DepartmentDetail({ departmentId }: { departmentId: string }) {
  const query = useDepartment(departmentId as DepartmentId);
  return (
    <QueryBoundary query={query}>
      {(department) => <DepartmentView department={department} />}
    </QueryBoundary>
  );
}
