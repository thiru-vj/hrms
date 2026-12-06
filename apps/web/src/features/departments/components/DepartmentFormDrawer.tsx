'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAllDepartments, useCreateDepartment, useUpdateDepartment } from '@hrms/app-core';
import type { CreateDepartmentInput } from '@hrms/data-access';
import { descendantIds, type Department } from '@hrms/domain';
import {
  Combobox,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Textarea,
  toast,
} from '@hrms/ui-web';
import { departmentFormSchema, type DepartmentForm } from '@hrms/validation';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { HeadPicker } from './HeadPicker';

const FIELDS = ['code', 'name', 'description', 'parentId', 'headEmployeeId'] as const;

function defaultsFor(department: Department | null): DepartmentForm {
  return {
    code: department?.code ?? '',
    name: department?.name ?? '',
    description: department?.description ?? '',
    parentId: department?.parent?.id ?? null,
    headEmployeeId: department?.head?.id ?? null,
  };
}

export interface DepartmentFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this department; `null` creates a new one. */
  department: Department | null;
  /** After a successful save. */
  onSaved?: (department: Department) => void;
}

/** Create / edit a department: code, name, description, parent and head. */
export function DepartmentFormDrawer({
  open,
  onOpenChange,
  department,
  onSaved,
}: DepartmentFormDrawerProps) {
  const create = useCreateDepartment();
  const update = useUpdateDepartment();
  const all = useAllDepartments();
  const form = useForm<DepartmentForm, unknown, CreateDepartmentInput>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: defaultsFor(department),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;

  // Load the edited department (or blank values) each time the drawer opens.
  useEffect(() => {
    if (open) form.reset(defaultsFor(department));
  }, [open, department, form]);

  const parentOptions = useMemo(() => {
    const rows = all.data ?? [];
    const excluded = department
      ? descendantIds(
          department.id,
          rows.map((d) => ({ id: d.id, parentId: d.parent?.id ?? null })),
        ).add(department.id)
      : new Set<string>();
    return rows
      .filter((d) => d.status === 'ACTIVE' && !excluded.has(d.id))
      .map((d) => ({ value: d.id, label: `${d.name} (${d.code})`, keywords: [d.code] }));
  }, [all.data, department]);

  async function onValid(values: CreateDepartmentInput) {
    try {
      const saved = department
        ? await update.mutateAsync({
            id: department.id,
            input: { ...values, version: department.version },
          })
        : await create.mutateAsync(values);
      toast.success(department ? `Saved ${saved.name}` : `Created ${saved.name}`);
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      handleServerError(error);
    }
  }

  return (
    <Form {...form}>
      <FormDrawer
        open={open}
        onOpenChange={onOpenChange}
        title={department ? `Edit ${department.name}` : 'New department'}
        description="Departments group employees. A department can sit under a parent department."
        submitLabel={department ? 'Save' : 'Create'}
        isDirty={form.formState.isDirty}
        isPending={create.isPending || update.isPending}
        onSubmit={form.handleSubmit(onValid)}
      >
        {rootError ? (
          <p role="alert" className="text-destructive-strong text-sm">
            {rootError}
          </p>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Code</FormLabel>
                <FormControl>
                  <Input autoComplete="off" placeholder="ENG" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input autoComplete="off" placeholder="Engineering" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="parentId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Parent department</FormLabel>
              <FormControl>
                <Combobox
                  options={parentOptions}
                  value={field.value ?? null}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="None (top level)"
                  searchPlaceholder="Search departments"
                  className="w-full"
                />
              </FormControl>
              <FormDescription>
                Optional. A department cannot sit under itself or its own sub-departments.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="headEmployeeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Head</FormLabel>
              <FormControl>
                <HeadPicker
                  value={field.value ?? null}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  current={department?.head ?? null}
                  className="w-full"
                />
              </FormControl>
              <FormDescription>Optional. Must be an active employee.</FormDescription>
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
                <Textarea rows={3} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormDrawer>
    </Form>
  );
}
