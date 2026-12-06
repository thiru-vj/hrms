'use client';

import {
  useAssignManager,
  useAssignRoles,
  useCan,
  useEmployee,
  useUpdateEmployee,
} from '@hrms/app-core';
import { toAppError } from '@hrms/data-access';
import type { Employee, EmployeeId } from '@hrms/domain';
import { Button, Form, Spinner, toast } from '@hrms/ui-web';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { routes } from '@/lib/routes';
import { useBreadcrumbLabel } from '@/shell/breadcrumb-context';
import { LoadingState, PageHeader, QueryBoundary } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import {
  EMPLOYEE_FORM_FIELDS,
  editEmployeeResolver,
  employeeToForm,
  type EditEmployeeFormValues,
  type EditEmployeeOutput,
} from '../lib/employee-form';
import { EmployeeFormSections } from './EmployeeFormSections';
import { FormRootError } from './FormRootError';

const sameRoles = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((r) => b.includes(r));

function EditEmployeeForm({
  employee,
  onReload,
}: {
  employee: Employee;
  onReload: () => Promise<Employee | undefined>;
}) {
  const router = useRouter();
  const can = useCan();
  const canAssignManager = can('employee:assign-manager');
  const canAssignRoles = can('user:assign-roles');
  const update = useUpdateEmployee();
  const assignManager = useAssignManager();
  const assignRoles = useAssignRoles();
  const [conflict, setConflict] = useState(false);
  const form = useForm<EditEmployeeFormValues, unknown, EditEmployeeOutput>({
    resolver: editEmployeeResolver,
    defaultValues: employeeToForm(employee),
  });
  const handleServerError = useServerFormErrors(form, {
    fields: EMPLOYEE_FORM_FIELDS,
    fieldMap: { managerId: 'reportingManagerId' },
  });
  const pending = update.isPending || assignManager.isPending || assignRoles.isPending;

  async function onSubmit(values: EditEmployeeOutput) {
    const { reportingManagerId, roles, ...input } = values;
    setConflict(false);
    try {
      let saved = await update.mutateAsync({ id: employee.id, input });
      if (canAssignManager && reportingManagerId !== (employee.manager?.id ?? null)) {
        saved = await assignManager.mutateAsync({
          id: employee.id,
          input: { managerId: reportingManagerId, version: saved.version },
        });
      }
      if (canAssignRoles && !sameRoles(roles, employee.roles)) {
        saved = await assignRoles.mutateAsync({
          id: employee.id,
          input: { roles, version: saved.version },
        });
      }
      toast.success(`Saved ${saved.fullName}`);
      router.push(routes.employees.detail(employee.id));
    } catch (error) {
      if (toAppError(error).code === 'VERSION_CONFLICT') {
        setConflict(true);
        return;
      }
      handleServerError(error);
    }
  }

  async function reload() {
    const latest = await onReload();
    if (latest) form.reset(employeeToForm(latest));
    setConflict(false);
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label={`Edit ${employee.fullName}`}
        className="max-w-4xl space-y-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        {conflict ? (
          <div
            role="alert"
            className="border-tertiary bg-tertiary-soft text-tertiary-strong flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm"
          >
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 flex-1">
              Someone else changed this employee while you were editing. Reload to get the latest
              version (your unsaved edits will be replaced), then make your changes again.
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
              <RefreshCw aria-hidden />
              Reload latest
            </Button>
          </div>
        ) : null}
        <EmployeeFormSections
          showReporting={canAssignManager}
          showAccess={canAssignRoles}
          selfId={employee.id}
          allowSchedule={false}
        />
        <FormRootError />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" asChild>
            <Link href={routes.employees.detail(employee.id)}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending ? <Spinner size="sm" label="Saving" /> : null}
            Save changes
          </Button>
        </div>
      </form>
    </Form>
  );
}

/** `/employees/[id]/edit`: the same sections as create, with optimistic-concurrency checks. */
export function EditEmployeePage({ employeeId }: { employeeId: EmployeeId }) {
  const query = useEmployee(employeeId);
  useBreadcrumbLabel(query.data?.fullName, routes.employees.detail(employeeId));
  return (
    <div className="space-y-6">
      <PageHeader
        title={query.data ? `Edit ${query.data.fullName}` : 'Edit employee'}
        description={query.data ? query.data.employeeCode : undefined}
      />
      <QueryBoundary query={query} loading={<LoadingState label="Loading employee" lines={8} />}>
        {(employee) => (
          <EditEmployeeForm
            key={employee.id}
            employee={employee}
            onReload={async () => (await query.refetch()).data}
          />
        )}
      </QueryBoundary>
    </div>
  );
}
