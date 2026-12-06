'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAllDesignations, useCreateDesignation, useUpdateDesignation } from '@hrms/app-core';
import type { CreateDesignationInput } from '@hrms/data-access';
import { descendantIds, type Designation } from '@hrms/domain';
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
  toast,
} from '@hrms/ui-web';
import { designationFormSchema, type DesignationForm } from '@hrms/validation';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';

const FIELDS = ['code', 'title', 'level', 'parentId'] as const;

function defaultsFor(designation: Designation | null): DesignationForm {
  return {
    code: designation?.code ?? '',
    title: designation?.title ?? '',
    level: designation?.level ?? 1,
    parentId: designation?.parent?.id ?? null,
  };
}

export interface DesignationFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this designation; `null` creates a new one. */
  designation: Designation | null;
}

/** Create / edit a designation: code, title, level and the designation it reports into. */
export function DesignationFormDrawer({
  open,
  onOpenChange,
  designation,
}: DesignationFormDrawerProps) {
  const create = useCreateDesignation();
  const update = useUpdateDesignation();
  const all = useAllDesignations();
  const form = useForm<DesignationForm, unknown, CreateDesignationInput>({
    resolver: zodResolver(designationFormSchema),
    defaultValues: defaultsFor(designation),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;

  useEffect(() => {
    if (open) form.reset(defaultsFor(designation));
  }, [open, designation, form]);

  const parentOptions = useMemo(() => {
    const rows = all.data ?? [];
    const excluded = designation
      ? descendantIds(
          designation.id,
          rows.map((d) => ({ id: d.id, parentId: d.parent?.id ?? null })),
        ).add(designation.id)
      : new Set<string>();
    return rows
      .filter((d) => d.status === 'ACTIVE' && !excluded.has(d.id))
      .map((d) => ({
        value: d.id,
        label: `${d.title} (level ${d.level})`,
        keywords: [d.code],
      }));
  }, [all.data, designation]);

  async function onValid(values: CreateDesignationInput) {
    try {
      const saved = designation
        ? await update.mutateAsync({
            id: designation.id,
            input: { ...values, version: designation.version },
          })
        : await create.mutateAsync(values);
      toast.success(designation ? `Saved ${saved.title}` : `Created ${saved.title}`);
      onOpenChange(false);
    } catch (error) {
      handleServerError(error);
    }
  }

  return (
    <Form {...form}>
      <FormDrawer
        open={open}
        onOpenChange={onOpenChange}
        title={designation ? `Edit ${designation.title}` : 'New designation'}
        description="Job titles with a seniority level. Higher levels are more senior."
        submitLabel={designation ? 'Save' : 'Create'}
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
                  <Input autoComplete="off" placeholder="SWE" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input autoComplete="off" placeholder="Software Engineer" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="level"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Level</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  className="w-28"
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={Number.isNaN(field.value) ? '' : field.value}
                  onChange={(event) => {
                    field.onChange(event.target.valueAsNumber);
                  }}
                />
              </FormControl>
              <FormDescription>1 is the most junior; up to 20.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="parentId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Reports into</FormLabel>
              <FormControl>
                <Combobox
                  options={parentOptions}
                  value={field.value ?? null}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  placeholder="None (top of the hierarchy)"
                  searchPlaceholder="Search designations"
                  className="w-full"
                />
              </FormControl>
              <FormDescription>Optional. Builds the designation hierarchy.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormDrawer>
    </Form>
  );
}
