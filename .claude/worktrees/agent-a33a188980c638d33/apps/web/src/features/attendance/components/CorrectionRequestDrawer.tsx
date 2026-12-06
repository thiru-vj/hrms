'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateCorrection } from '@hrms/app-core';
import type { CreateCorrectionInput } from '@hrms/data-access';
import type { IsoDate } from '@hrms/domain';
import {
  DatePicker,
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
import { correctionRequestSchema, type CorrectionRequestForm } from '@hrms/validation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';

/** `YYYY-MM-DD` ⇄ a local-midnight `Date` for the date picker. */
function isoToDate(value: string | null | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function dateToIso(date: Date | undefined): string {
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface CorrectionRequestDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Today in the employee's zone: only earlier days can be corrected. */
  today: IsoDate;
  /** Pre-filled work date (e.g. the calendar day that was clicked). */
  initialDate?: IsoDate | null;
}

const EMPTY: CorrectionRequestForm = {
  workDate: '',
  checkInTime: '',
  checkOutTime: '',
  reason: '',
};

/** Ask for a fix to a past day's check-in and / or check-out (B19). */
export function CorrectionRequestDrawer({
  open,
  onOpenChange,
  today,
  initialDate,
}: CorrectionRequestDrawerProps) {
  const create = useCreateCorrection();
  const form = useForm<CorrectionRequestForm, unknown, CreateCorrectionInput>({
    resolver: zodResolver(correctionRequestSchema),
    defaultValues: EMPTY,
  });
  const handleServerError = useServerFormErrors(form);
  const { reset } = form;

  useEffect(() => {
    if (open) reset({ ...EMPTY, workDate: initialDate ?? '' });
  }, [open, initialDate, reset]);

  const onValid = (input: CreateCorrectionInput) => {
    create.mutate(input, {
      onSuccess: () => {
        toast.success('Correction requested', {
          description: 'Your manager will review it.',
        });
        onOpenChange(false);
      },
      onError: handleServerError,
    });
  };

  const latest = isoToDate(today);

  return (
    <Form {...form}>
      <FormDrawer
        open={open}
        onOpenChange={onOpenChange}
        title="Request a correction"
        description="Fix a wrong or missing check-in or check-out on a past day. Times are in your time zone."
        onSubmit={(event) => form.handleSubmit(onValid)(event)}
        isDirty={form.formState.isDirty}
        isPending={create.isPending}
        submitLabel="Send request"
        size="md"
      >
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="workDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Day</FormLabel>
                <FormControl>
                  <DatePicker
                    value={isoToDate(field.value)}
                    onValueChange={(date) => {
                      field.onChange(dateToIso(date));
                    }}
                    onBlur={field.onBlur}
                    placeholder="Pick a past day"
                    {...(latest
                      ? { disabledDates: { from: latest, to: new Date(9999, 0, 1) } }
                      : {})}
                    className="w-full"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="checkInTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Check-in</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="checkOutTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Check-out</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <p className="text-muted-foreground text-xs">
            Leave a time empty to keep what was recorded.
          </p>
          <FormField
            control={form.control}
            name="reason"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Reason</FormLabel>
                <FormControl>
                  <Textarea rows={4} maxLength={500} {...field} />
                </FormControl>
                <FormDescription>Your reviewer sees this.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </FormDrawer>
    </Form>
  );
}
