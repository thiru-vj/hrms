'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateHoliday, useUpdateHoliday } from '@hrms/app-core';
import type { CreateHolidayInput } from '@hrms/data-access';
import type { Holiday } from '@hrms/domain';
import {
  Form,
  FormControl,
  FormDescription,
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
} from '@hrms/ui-web';
import { holidayFormSchema, type HolidayForm } from '@hrms/validation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { HOLIDAY_TYPE_LABEL } from './holiday-labels';

const FIELDS = ['date', 'name', 'type', 'description'] as const;

function defaultsFor(holiday: Holiday | null, defaultDate: string): HolidayForm {
  return {
    date: holiday?.date ?? defaultDate,
    name: holiday?.name ?? '',
    type: holiday?.type ?? 'PUBLIC',
    description: holiday?.description ?? '',
  };
}

export interface HolidayFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this holiday; `null` adds one. */
  holiday: Holiday | null;
  /** Prefilled date for a new holiday. */
  defaultDate: string;
}

/** Add / edit a holiday. One holiday per date; leave day counts update right away. */
export function HolidayFormDrawer({
  open,
  onOpenChange,
  holiday,
  defaultDate,
}: HolidayFormDrawerProps) {
  const create = useCreateHoliday();
  const update = useUpdateHoliday();
  const form = useForm<HolidayForm, unknown, CreateHolidayInput>({
    resolver: zodResolver(holidayFormSchema),
    defaultValues: defaultsFor(holiday, defaultDate),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;

  useEffect(() => {
    if (open) form.reset(defaultsFor(holiday, defaultDate));
  }, [open, holiday, defaultDate, form]);

  async function onValid(values: CreateHolidayInput) {
    try {
      const saved = holiday
        ? await update.mutateAsync({
            id: holiday.id,
            input: { ...values, version: holiday.version },
          })
        : await create.mutateAsync(values);
      toast.success(holiday ? `Saved ${saved.name}` : `Added ${saved.name}`);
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
        title={holiday ? `Edit ${holiday.name}` : 'Add holiday'}
        description="Holidays are not counted as leave days and get no attendance record."
        submitLabel={holiday ? 'Save' : 'Add'}
        isDirty={form.formState.isDirty}
        isPending={create.isPending || update.isPending}
        onSubmit={form.handleSubmit(onValid)}
        size="md"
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
                <Input autoComplete="off" placeholder="Founders' Day" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
              <FormControl>
                <Input type="date" className="w-48" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="PUBLIC">{HOLIDAY_TYPE_LABEL.PUBLIC}</SelectItem>
                  <SelectItem value="OPTIONAL">{HOLIDAY_TYPE_LABEL.OPTIONAL}</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Optional holidays are shown as optional in calendars.
              </FormDescription>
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
