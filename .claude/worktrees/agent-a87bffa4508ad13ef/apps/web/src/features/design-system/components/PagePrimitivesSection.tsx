'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AppError, type AppErrorKind, type SortSpec } from '@hrms/data-access';
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
  type ComboboxOption,
} from '@hrms/ui-web';
import {
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
  useQuery,
} from '@tanstack/react-query';
import {
  Ban,
  CalendarCheck,
  Pencil,
  UserMinus,
  UserRound,
  Users,
  UserX,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  ChartCard,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterCombobox,
  FilterDateRange,
  FilterSelect,
  FormDrawer,
  StatCard,
  badgeColumn,
  createActionsColumn,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
  type IsoDateRangeValue,
} from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { GallerySection, Specimen } from './GalleryLayout';
import {
  DEMO_DEPARTMENTS,
  listDemoEmployees,
  type DemoEmployee,
  type DemoMode,
  type DemoSortField,
  type DemoStatus,
} from './pagePrimitivesDemoData';

const STATUS_LABEL: Record<DemoStatus, string> = {
  ACTIVE: 'Active',
  ON_LEAVE: 'On leave',
  INACTIVE: 'Inactive',
};
const STATUS_ICON: Record<DemoStatus, LucideIcon> = {
  ACTIVE: UserRound,
  ON_LEAVE: CalendarCheck,
  INACTIVE: Ban,
};
const STATUS_OPTIONS = (Object.keys(STATUS_LABEL) as DemoStatus[]).map((value) => ({
  value,
  label: STATUS_LABEL[value],
}));
const DEPARTMENT_OPTIONS: readonly ComboboxOption[] = DEMO_DEPARTMENTS.map((name) => ({
  value: name,
  label: name,
}));

const DEFAULT_SORT: SortSpec<DemoSortField>[] = [{ field: 'name', direction: 'asc' }];

/** Columns live at module scope so their identity is stable (TanStack Table v9 rule). */
const COLUMNS: DataTableColumnDef<DemoEmployee>[] = [
  textColumn<DemoEmployee>({
    id: 'name',
    header: 'Name',
    accessor: (e) => e.name,
    enableHiding: false,
    meta: { cellClassName: 'font-medium' },
  }),
  textColumn<DemoEmployee>({ id: 'code', header: 'Code', accessor: (e) => e.code }),
  textColumn<DemoEmployee>({
    id: 'email',
    header: 'Email',
    accessor: (e) => e.email,
    enableSorting: false,
  }),
  textColumn<DemoEmployee>({
    id: 'department',
    header: 'Department',
    accessor: (e) => e.department,
  }),
  badgeColumn<DemoEmployee, DemoStatus>({
    id: 'status',
    header: 'Status',
    accessor: (e) => e.status,
    tone: { ACTIVE: 'success', ON_LEAVE: 'warning', INACTIVE: 'muted' },
    label: STATUS_LABEL,
    icon: STATUS_ICON,
  }),
  dateColumn<DemoEmployee>({ id: 'hireDate', header: 'Hired', accessor: (e) => e.hireDate }),
  createActionsColumn<DemoEmployee>(
    (e) => [
      {
        label: 'Edit',
        icon: Pencil,
        onSelect: () => toast.info(`Edit ${e.name}`),
      },
      e.status !== 'INACTIVE' && {
        label: 'Deactivate',
        icon: UserMinus,
        variant: 'destructive',
        separatorBefore: true,
        onSelect: () => toast.warning(`Deactivate ${e.name}`),
      },
    ],
    { rowLabel: (e) => e.name },
  ),
];

interface DemoFilters {
  q: string;
  status: DemoStatus | undefined;
  department: string | undefined;
  hired: IsoDateRangeValue;
}

const NO_FILTERS: DemoFilters = { q: '', status: undefined, department: undefined, hired: {} };

/**
 * List page skeleton with a fake service. Real pages keep this state in the URL with
 * `useListQueryState`; the gallery keeps it local so it has no routing dependency.
 */
function DataTableDemo() {
  const [mode, setMode] = useState<DemoMode>('normal');
  const [listQuery, setListQuery] = useState({
    page: 0,
    size: 10,
    sort: DEFAULT_SORT,
  });
  const [filters, setFilters] = useState<DemoFilters>(NO_FILTERS);
  const [selection, setSelection] = useState<Record<string, true>>({});

  const serviceQuery = useMemo(
    () => ({
      ...listQuery,
      q: filters.q,
      status: filters.status,
      department: filters.department,
      hiredFrom: filters.hired.from,
      hiredTo: filters.hired.to,
    }),
    [listQuery, filters],
  );
  const result = useQuery({
    queryKey: ['design-system', 'employees', serviceQuery, mode],
    queryFn: () => listDemoEmployees(serviceQuery, mode),
    placeholderData: keepPreviousData,
    retry: false,
  });

  function updateFilters(patch: Partial<DemoFilters>) {
    setFilters((previous) => ({ ...previous, ...patch }));
    setListQuery((previous) => ({ ...previous, page: 0 }));
  }

  const activeCount =
    (filters.q ? 1 : 0) +
    (filters.status ? 1 : 0) +
    (filters.department ? 1 : 0) +
    (filters.hired.from ? 1 : 0);
  const selectedCount = Object.keys(selection).length;

  return (
    <div className="space-y-4">
      <FilterBar
        search={{
          value: filters.q,
          onChange: (q) => {
            updateFilters({ q });
          },
          placeholder: 'Search name or code',
        }}
        activeCount={activeCount}
        onClear={() => {
          updateFilters(NO_FILTERS);
        }}
        actions={
          <Select
            value={mode}
            onValueChange={(value) => {
              setMode(value as DemoMode);
            }}
          >
            <SelectTrigger aria-label="Simulate service" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal service</SelectItem>
              <SelectItem value="slow">Slow service</SelectItem>
              <SelectItem value="empty">Empty result</SelectItem>
              <SelectItem value="error">Failing service</SelectItem>
            </SelectContent>
          </Select>
        }
      >
        <FilterSelect
          label="Status"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(status) => {
            updateFilters({ status });
          }}
        />
        <FilterCombobox
          label="Department"
          value={filters.department}
          options={DEPARTMENT_OPTIONS}
          onChange={(department) => {
            updateFilters({ department });
          }}
        />
        <FilterDateRange
          label="Hired between"
          value={filters.hired}
          onChange={(hired) => {
            updateFilters({ hired });
          }}
        />
      </FilterBar>
      <DataTable<DemoEmployee, DemoSortField>
        label="Sample employees"
        data={result.data}
        columns={COLUMNS}
        query={listQuery}
        onQueryChange={setListQuery}
        getRowId={(e) => e.id}
        isLoading={result.isPending}
        isFetching={result.isFetching}
        error={result.error}
        onRetry={() => {
          setMode('normal');
        }}
        enableRowSelection={(e) => e.status !== 'INACTIVE'}
        rowSelection={selection}
        onRowSelectionChange={setSelection}
        rowLabel={(e) => e.name}
        initialColumnVisibility={{ email: false }}
        stickyFirstColumn
        onRowClick={(e) => toast.info(`Open ${e.name}`)}
        toolbar={
          selectedCount > 0 ? (
            <span className="text-muted-foreground text-sm">{selectedCount} selected</span>
          ) : undefined
        }
      />
    </div>
  );
}

function StatCardsDemo() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard
        label="Headcount"
        value="137"
        icon={Users}
        delta={{ value: '+4', trend: 'up', label: 'vs last month' }}
        href="/employees"
      />
      <StatCard
        label="Absent today"
        value="6"
        icon={UserX}
        delta={{ value: '+2', trend: 'up', tone: 'negative', label: 'vs yesterday' }}
      />
      <StatCard label="Pending approvals" value="17" isLoading />
    </div>
  );
}

const BARS = [
  { label: 'Mon', value: 92 },
  { label: 'Tue', value: 88 },
  { label: 'Wed', value: 95 },
  { label: 'Thu', value: 81 },
  { label: 'Fri', value: 74 },
];

function ChartCardsDemo() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ChartCard title="Attendance this week" description="Children slot (Recharts goes here)">
        <ul className="flex h-full items-end gap-3" aria-label="Attendance by day">
          {BARS.map((bar) => (
            <li
              key={bar.label}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span
                className="bg-primary w-full rounded-t-sm"
                style={{ height: `${bar.value}%` }}
                aria-hidden
              />
              <span className="text-muted-foreground text-xs">
                {bar.label} <span className="sr-only">{bar.value}%</span>
              </span>
            </li>
          ))}
        </ul>
      </ChartCard>
      <ChartCard title="Leave by type" isLoading />
      <ChartCard title="Overtime" isEmpty />
      <ChartCard
        title="Headcount trend"
        error={AppError.of('TIMEOUT')}
        onRetry={() => toast.info('Retry')}
      />
    </div>
  );
}

const KIND_SAMPLES: Record<AppErrorKind, AppError> = {
  validation: AppError.of('VALIDATION_ERROR'),
  unauthenticated: AppError.of('SESSION_EXPIRED'),
  forbidden: AppError.of('FORBIDDEN'),
  not_found: AppError.of('NOT_FOUND'),
  conflict: AppError.of('VERSION_CONFLICT'),
  rate_limited: AppError.of('RATE_LIMITED'),
  network: AppError.of('NETWORK_ERROR'),
  server: AppError.of('SERVER_ERROR', undefined, { correlationId: 'req-01HZX4K9Q2' }),
};

function ErrorStateDemo() {
  const [kind, setKind] = useState<AppErrorKind>('server');
  return (
    <div className="space-y-3">
      <Select
        value={kind}
        onValueChange={(value) => {
          setKind(value as AppErrorKind);
        }}
      >
        <SelectTrigger aria-label="Error kind" className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(KIND_SAMPLES) as AppErrorKind[]).map((value) => (
            <SelectItem key={value} value={value}>
              {value}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ErrorState error={KIND_SAMPLES[kind]} titleAs="h3" onRetry={() => toast.info('Retry')} />
    </div>
  );
}

function ConfirmDialogDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <ConfirmDialog
        trigger={<Button variant="destructive">Deactivate employee</Button>}
        title="Deactivate Ada Lovelace?"
        description="She loses access immediately. You can reactivate her later."
        confirmLabel="Deactivate"
        variant="destructive"
        onConfirm={async () => {
          await new Promise((resolve) => setTimeout(resolve, 800));
          toast.success('Employee deactivated');
        }}
      />
      <ConfirmDialog
        trigger={<Button variant="outline">Reject request</Button>}
        title="Reject this leave request?"
        description="The employee is notified with your comment."
        confirmLabel="Reject"
        variant="destructive"
        reason={{ label: 'Comment', placeholder: 'Why is it rejected?' }}
        onConfirm={(reason) => {
          toast.success(`Rejected: ${reason}`);
        }}
      />
      <ConfirmDialog
        trigger={<Button variant="secondary-outline">Approve</Button>}
        title="Approve this request?"
        confirmLabel="Approve"
        reason={{ label: 'Comment', required: false }}
        onConfirm={() => {
          toast.success('Approved');
        }}
      />
    </div>
  );
}

const departmentSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters.'),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,6}$/, 'Use 2–6 capital letters.'),
  description: z.string().max(200, 'Keep it under 200 characters.'),
});
type DepartmentInput = z.input<typeof departmentSchema>;
type DepartmentOutput = z.output<typeof departmentSchema>;

const DEPARTMENT_DEFAULTS: DepartmentInput = { name: '', code: '', description: '' };

/** Simulated save: "Finance" is taken, so the server answers with field errors. */
async function saveDepartment(values: DepartmentOutput): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  if (values.name.toLowerCase() === 'finance') {
    throw AppError.of('VALIDATION_ERROR', undefined, {
      correlationId: 'req-01HZX7M3B8',
      fieldErrors: [
        { field: 'name', code: 'taken', message: 'A department with this name already exists.' },
        { field: 'budgetOwner', code: 'required', message: 'A budget owner is required.' },
      ],
    });
  }
}

function FormDrawerDemo() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const form = useForm<DepartmentInput, unknown, DepartmentOutput>({
    resolver: zodResolver(departmentSchema),
    defaultValues: DEPARTMENT_DEFAULTS,
  });
  const handleServerError = useServerFormErrors(form, { fields: ['name', 'code', 'description'] });
  const rootError = form.formState.errors.root?.server?.message;

  async function onValid(values: DepartmentOutput) {
    setPending(true);
    try {
      await saveDepartment(values);
      toast.success(`Saved ${values.name}`);
      form.reset(DEPARTMENT_DEFAULTS);
      setOpen(false);
    } catch (error) {
      handleServerError(error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Form {...form}>
      <Button
        variant="outline"
        onClick={() => {
          form.reset(DEPARTMENT_DEFAULTS);
          setOpen(true);
        }}
      >
        New department
      </Button>
      <FormDrawer
        open={open}
        onOpenChange={setOpen}
        title="New department"
        description='Try the name "Finance" to see server field errors.'
        submitLabel="Create"
        isDirty={form.formState.isDirty}
        isPending={pending}
        onSubmit={form.handleSubmit(onValid)}
      >
        {rootError ? (
          <p role="alert" className="text-destructive-strong text-sm">
            {rootError}
          </p>
        ) : null}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Code</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea rows={4} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormDrawer>
    </Form>
  );
}

/** The B11 shared page primitives (`@/shared/components`, `@/shared/hooks`, `@/shared/forms`). */
export function PagePrimitivesSection() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <GallerySection
        id="page-primitives"
        title="Page primitives"
        description="Shared building blocks for feature pages, from @/shared. The table runs against an in-file fake service with simulated latency, paging, sorting and filtering."
      >
        <Specimen
          wide
          title="DataTable + FilterBar"
          components="DataTable · FilterBar · textColumn · badgeColumn · dateColumn · createActionsColumn"
        >
          <DataTableDemo />
        </Specimen>
        <Specimen wide title="Stat cards" components="StatCard">
          <StatCardsDemo />
        </Specimen>
        <Specimen
          wide
          title="Chart cards"
          components="ChartCard (content · loading · empty · error)"
        >
          <ChartCardsDemo />
        </Specimen>
        <Specimen title="Empty state" components="EmptyState">
          <EmptyState
            bordered
            titleAs="h3"
            title="No departments yet"
            description="Create the first department to start organizing people."
            action={<Button size="sm">New department</Button>}
          />
        </Specimen>
        <Specimen title="Error state" components="ErrorState (per AppError kind)">
          <ErrorStateDemo />
        </Specimen>
        <Specimen title="Confirm dialog" components="ConfirmDialog">
          <ConfirmDialogDemo />
        </Specimen>
        <Specimen title="Form drawer" components="FormDrawer · useServerFormErrors">
          <FormDrawerDemo />
        </Specimen>
      </GallerySection>
    </QueryClientProvider>
  );
}
