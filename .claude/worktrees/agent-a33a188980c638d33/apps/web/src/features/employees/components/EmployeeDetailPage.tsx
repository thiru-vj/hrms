'use client';

import { useCan, useEmployee, useEmployeeTeam } from '@hrms/app-core';
import type { EmployeeSortField, ListQuery } from '@hrms/data-access';
import type { Address, Employee, EmployeeId, EmployeeSummary } from '@hrms/domain';
import { formatDate } from '@hrms/shared-utils';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@hrms/ui-web';
import { CalendarDays, Clock, Pencil, UserCheck, UserX, Users } from 'lucide-react';
import Link from 'next/link';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { roleLabel, roleTone } from '@/lib/roles';
import { routes } from '@/lib/routes';
import { useBreadcrumbLabel } from '@/shell/breadcrumb-context';
import {
  DataTable,
  EMPTY_CELL,
  EmptyState,
  LoadingState,
  QueryBoundary,
  badgeColumn,
  createDataTableColumnHelper,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import {
  EMPLOYMENT_STATUS_ICON,
  EMPLOYMENT_STATUS_LABEL,
  EMPLOYMENT_STATUS_TONE,
  EMPLOYMENT_TYPE_LABEL,
  GENDER_LABEL,
  isWorkingStatus,
} from '../lib/labels';
import { EmployeeIdentity, EmploymentStatusBadge } from './EmployeeIdentity';
import { ActivateEmployeeDialog, DeactivateEmployeeDialog } from './LifecycleDialogs';

export const EMPLOYEE_TABS = ['overview', 'job', 'reporting', 'attendance', 'leave'] as const;
export type EmployeeTab = (typeof EMPLOYEE_TABS)[number];

const TAB_LABEL: Record<EmployeeTab, string> = {
  overview: 'Overview',
  job: 'Job',
  reporting: 'Reporting line',
  attendance: 'Attendance',
  leave: 'Leave',
};

/** A definition list row; empty values show a dash. */
export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  const empty = children === null || children === undefined || children === '';
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</dt>
      <dd className="text-foreground text-sm break-words">{empty ? EMPTY_CELL : children}</dd>
    </div>
  );
}

export function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>
      </CardContent>
    </Card>
  );
}

export function formatAddress(address: Address | null): string | null {
  if (!address) return null;
  return [
    address.line1,
    address.line2,
    [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    address.countryCode,
  ]
    .filter(Boolean)
    .join('\n');
}

const date = (value: string | null) => (value ? formatDate(value, { style: 'medium' }) : null);

function OverviewTab({ employee }: { employee: Employee }) {
  const contact = employee.emergencyContact;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DetailCard title="Contact">
        <DetailItem label="Work email">
          <a
            className="text-primary underline-offset-4 hover:underline"
            href={`mailto:${employee.workEmail}`}
          >
            {employee.workEmail}
          </a>
        </DetailItem>
        <DetailItem label="Personal email">{employee.personalEmail}</DetailItem>
        <DetailItem label="Phone">{employee.phone}</DetailItem>
        <DetailItem label="Address">
          {employee.address ? (
            <span className="whitespace-pre-line">{formatAddress(employee.address)}</span>
          ) : null}
        </DetailItem>
      </DetailCard>
      <DetailCard title="Personal">
        <DetailItem label="Date of birth">{date(employee.dateOfBirth)}</DetailItem>
        <DetailItem label="Gender">
          {employee.gender ? GENDER_LABEL[employee.gender] : null}
        </DetailItem>
        <DetailItem label="Emergency contact">
          {contact ? `${contact.name} (${contact.relationship}) · ${contact.phone}` : null}
        </DetailItem>
      </DetailCard>
    </div>
  );
}

function JobTab({ employee }: { employee: Employee }) {
  return (
    <DetailCard title="Employment">
      <DetailItem label="Employee code">{employee.employeeCode}</DetailItem>
      <DetailItem label="Status">
        <EmploymentStatusBadge status={employee.employmentStatus} />
      </DetailItem>
      <DetailItem label="Department">{employee.department?.name}</DetailItem>
      <DetailItem label="Designation">
        {employee.designation
          ? `${employee.designation.title} · level ${employee.designation.level}`
          : null}
      </DetailItem>
      <DetailItem label="Employment type">
        {EMPLOYMENT_TYPE_LABEL[employee.employmentType]}
      </DetailItem>
      <DetailItem label="Date of joining">{date(employee.dateOfJoining)}</DetailItem>
      <DetailItem label="Exit date">{date(employee.dateOfExit)}</DetailItem>
      <DetailItem label="Work schedule">
        {employee.workSchedule?.name ?? 'Organization default'}
      </DetailItem>
      <DetailItem label="Time zone">
        {employee.effectiveTimeZone}
        {employee.timeZone ? null : (
          <span className="text-muted-foreground"> (organization default)</span>
        )}
      </DetailItem>
      <DetailItem label="Roles">
        <span className="flex flex-wrap gap-1">
          {employee.roles.map((role) => (
            <Badge key={role} tone={roleTone(role)}>
              {roleLabel(role)}
            </Badge>
          ))}
        </span>
      </DetailItem>
    </DetailCard>
  );
}

const teamColumn = createDataTableColumnHelper<EmployeeSummary>();
const TEAM_COLUMNS: DataTableColumnDef<EmployeeSummary>[] = [
  teamColumn.accessor((e) => e.lastName, {
    id: 'lastName',
    header: 'Name',
    enableHiding: false,
    cell: ({ row }) => <EmployeeIdentity employee={row.original} />,
  }),
  textColumn({ id: 'designation', header: 'Designation', accessor: (e) => e.designation?.title }),
  badgeColumn({
    id: 'employmentStatus',
    header: 'Status',
    accessor: (e) => e.employmentStatus,
    tone: EMPLOYMENT_STATUS_TONE,
    label: EMPLOYMENT_STATUS_LABEL,
    icon: EMPLOYMENT_STATUS_ICON,
  }),
];

function ReportingTab({ employee }: { employee: Employee }) {
  const [query, setQuery] = useState<
    Required<Pick<ListQuery<EmployeeSortField>, 'page' | 'size' | 'sort'>>
  >({
    page: 0,
    size: 10,
    sort: [{ field: 'lastName', direction: 'asc' }],
  });
  const team = useEmployeeTeam(employee.id, query);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reports to</CardTitle>
        </CardHeader>
        <CardContent>
          {employee.manager ? (
            <EmployeeIdentity employee={employee.manager} />
          ) : (
            <p className="text-muted-foreground text-sm">No manager: top of the reporting line.</p>
          )}
        </CardContent>
      </Card>
      <section aria-labelledby="direct-reports" className="space-y-2">
        <h2 id="direct-reports" className="text-foreground text-base font-semibold">
          Direct reports
        </h2>
        <DataTable<EmployeeSummary, EmployeeSortField>
          label={`Direct reports of ${employee.fullName}`}
          data={team.data}
          columns={TEAM_COLUMNS}
          query={query}
          onQueryChange={setQuery}
          getRowId={(e) => e.id}
          isLoading={team.isPending}
          isFetching={team.isFetching}
          error={team.error}
          onRetry={() => void team.refetch()}
          enableColumnVisibility={false}
          empty={
            <EmptyState
              size="sm"
              titleAs="p"
              icon={Users}
              title="No direct reports"
              description={`Nobody reports to ${employee.firstName} yet.`}
            />
          }
        />
      </section>
    </div>
  );
}

interface PanelLink {
  href: Route;
  label: string;
}

function LinkPanel({
  icon,
  title,
  description,
  links,
}: {
  icon: typeof Clock;
  title: string;
  description: string;
  links: { href: Route; label: string }[];
}) {
  return (
    <EmptyState
      bordered
      icon={icon}
      title={title}
      description={description}
      action={
        links.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-2">
            {links.map((link) => (
              <Button key={link.href} variant="outline" size="sm" asChild>
                <Link href={link.href}>{link.label}</Link>
              </Button>
            ))}
          </div>
        ) : undefined
      }
    />
  );
}

function EmployeeHeader({ employee }: { employee: Employee }) {
  const can = useCan();
  const [dialog, setDialog] = useState<'deactivate' | 'activate' | null>(null);
  const working = isWorkingStatus(employee.employmentStatus);
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <h1 className="sr-only">{employee.fullName}</h1>
        <EmployeeIdentity employee={employee} link={false} size="lg" />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <EmploymentStatusBadge status={employee.employmentStatus} />
          <span className="text-muted-foreground">
            {[employee.designation?.title, employee.department?.name].filter(Boolean).join(' · ') ||
              'No department or designation'}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {can('employee:update') ? (
          <Button variant="outline" asChild>
            <Link href={routes.employees.edit(employee.id)}>
              <Pencil aria-hidden />
              Edit
            </Link>
          </Button>
        ) : null}
        {can('employee:deactivate') && working ? (
          <Button
            variant="destructive"
            onClick={() => {
              setDialog('deactivate');
            }}
          >
            <UserX aria-hidden />
            Deactivate
          </Button>
        ) : null}
        {can('employee:deactivate') && employee.employmentStatus !== 'ACTIVE' ? (
          <Button
            variant="outline"
            onClick={() => {
              setDialog('activate');
            }}
          >
            <UserCheck aria-hidden />
            Reactivate
          </Button>
        ) : null}
      </div>
      {dialog === 'deactivate' ? (
        <DeactivateEmployeeDialog
          employee={employee}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        />
      ) : null}
      {dialog === 'activate' ? (
        <ActivateEmployeeDialog
          employee={employee}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        />
      ) : null}
    </header>
  );
}

function EmployeeDetail({ employee }: { employee: Employee }) {
  const can = useCan();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = searchParams.get('tab');
  const tab: EmployeeTab = EMPLOYEE_TABS.includes(raw as EmployeeTab)
    ? (raw as EmployeeTab)
    : 'overview';

  function selectTab(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    const qs = params.toString();
    router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
  }

  const attendanceLinks: PanelLink[] = [];
  if (can('attendance:read:team')) {
    attendanceLinks.push({ href: routes.attendance.team, label: 'Team attendance' });
  }
  if (can('attendance:read:any')) {
    attendanceLinks.push({
      href: routes.attendance.organization,
      label: 'Organization attendance',
    });
  }
  const leaveLinks: PanelLink[] = [{ href: routes.leave.calendar, label: 'Leave calendar' }];
  if (can('leave:approve')) leaveLinks.push({ href: routes.approvals, label: 'Approvals' });

  return (
    <div className="space-y-6">
      <EmployeeHeader employee={employee} />
      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList>
          {EMPLOYEE_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {TAB_LABEL[value]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="pt-4">
          <OverviewTab employee={employee} />
        </TabsContent>
        <TabsContent value="job" className="pt-4">
          <JobTab employee={employee} />
        </TabsContent>
        <TabsContent value="reporting" className="pt-4">
          <ReportingTab employee={employee} />
        </TabsContent>
        <TabsContent value="attendance" className="pt-4">
          <LinkPanel
            icon={Clock}
            title="Attendance history"
            description={`${employee.firstName}'s attendance records will show here. Until then, use the attendance pages.`}
            links={attendanceLinks}
          />
        </TabsContent>
        <TabsContent value="leave" className="pt-4">
          <LinkPanel
            icon={CalendarDays}
            title="Leave"
            description={`${employee.firstName}'s balances and requests will show here. Until then, use the leave pages.`}
            links={leaveLinks}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** `/employees/[id]`: header with lifecycle actions and the profile tabs. */
export function EmployeeDetailPage({ employeeId }: { employeeId: EmployeeId }) {
  const query = useEmployee(employeeId);
  useBreadcrumbLabel(query.data?.fullName);
  return (
    <QueryBoundary query={query} loading={<LoadingState label="Loading employee" lines={6} />}>
      {(employee) => <EmployeeDetail employee={employee} />}
    </QueryBoundary>
  );
}
