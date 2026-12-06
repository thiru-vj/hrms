'use client';

import { useCan, useCreateEmployee, useCurrentUser } from '@hrms/app-core';
import type { CreateEmployeeInput } from '@hrms/data-access';
import { toIsoDate } from '@hrms/shared-utils';
import { Button, Form, Spinner, toast } from '@hrms/ui-web';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { routes } from '@/lib/routes';
import { PageHeader } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import {
  EMPLOYEE_FORM_FIELDS,
  blankEmployeeForm,
  createEmployeeResolver,
  type EmployeeFormValues,
} from '../lib/employee-form';
import { EmployeeFormSections } from './EmployeeFormSections';
import { FormRootError } from './FormRootError';

/** `/employees/new`: the multi-section create form (admin). */
export function NewEmployeePage() {
  const router = useRouter();
  const can = useCan();
  const timeZone = useCurrentUser()?.timeZone ?? 'UTC';
  const create = useCreateEmployee();
  const form = useForm<EmployeeFormValues, unknown, CreateEmployeeInput>({
    resolver: createEmployeeResolver,
    defaultValues: blankEmployeeForm(toIsoDate(new Date(), timeZone)),
  });
  const handleServerError = useServerFormErrors(form, { fields: EMPLOYEE_FORM_FIELDS });

  async function onSubmit(input: CreateEmployeeInput) {
    try {
      const created = await create.mutateAsync(input);
      toast.success(`${created.fullName} added as ${created.employeeCode}`);
      router.push(routes.employees.detail(created.id));
    } catch (error) {
      handleServerError(error);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New employee"
        description="Add an employee and their sign-in account. A code like EMP-00042 is assigned automatically."
      />
      <Form {...form}>
        <form
          noValidate
          aria-label="New employee"
          className="max-w-4xl space-y-6"
          onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
        >
          <EmployeeFormSections
            showReporting={can('employee:assign-manager')}
            showAccess={can('user:assign-roles')}
            allowSchedule
          />
          <FormRootError />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" asChild>
              <Link href={routes.employees.list}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              disabled={create.isPending}
              aria-busy={create.isPending || undefined}
            >
              {create.isPending ? <Spinner size="sm" label="Saving" /> : null}
              Create employee
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
