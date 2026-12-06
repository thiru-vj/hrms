'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateSchedule, useUpdateSchedule } from '@hrms/app-core';
import type { CreateScheduleInput } from '@hrms/data-access';
import type { WorkSchedule } from '@hrms/domain';
import {
  Checkbox,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Label,
  Switch,
  toast,
} from '@hrms/ui-web';
import { scheduleFormSchema, type ScheduleForm } from '@hrms/validation';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { WEEKDAY_OPTIONS, formatDuration, shiftMinutes } from './weekdays';

const FIELDS = [
  'name',
  'startTime',
  'endTime',
  'graceMinutes',
  'workingDays',
  'isDefault',
] as const;

function defaultsFor(schedule: WorkSchedule | null): ScheduleForm {
  return {
    name: schedule?.name ?? '',
    startTime: schedule?.startTime ?? '09:00',
    endTime: schedule?.endTime ?? '18:00',
    graceMinutes: schedule?.graceMinutes ?? 10,
    workingDays: schedule ? [...schedule.workingDays] : [1, 2, 3, 4, 5],
    isDefault: schedule?.isDefault ?? false,
  };
}

export interface ScheduleFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this schedule; `null` creates one. */
  schedule: WorkSchedule | null;
}

/** Create / edit a work schedule: hours, grace period, working days and the default flag. */
export function ScheduleFormDrawer({ open, onOpenChange, schedule }: ScheduleFormDrawerProps) {
  const create = useCreateSchedule();
  const update = useUpdateSchedule();
  const form = useForm<ScheduleForm, unknown, CreateScheduleInput>({
    resolver: zodResolver(scheduleFormSchema),
    defaultValues: defaultsFor(schedule),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;
  const [startTime, endTime] = useWatch({ control: form.control, name: ['startTime', 'endTime'] });
  const validTimes = /^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime);
  const overnight = validTimes && endTime <= startTime && startTime !== endTime;

  useEffect(() => {
    if (open) form.reset(defaultsFor(schedule));
  }, [open, schedule, form]);

  async function onValid(values: CreateScheduleInput) {
    try {
      const saved = schedule
        ? await update.mutateAsync({
            id: schedule.id,
            input: { ...values, version: schedule.version },
          })
        : await create.mutateAsync(values);
      toast.success(schedule ? `Saved ${saved.name}` : `Created ${saved.name}`);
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
        title={schedule ? `Edit ${schedule.name}` : 'New work schedule'}
        description="Working hours and days. Attendance uses them for lateness; leave uses the working days."
        submitLabel={schedule ? 'Save' : 'Create'}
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
                <Input autoComplete="off" placeholder="General" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Starts</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ends</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {validTimes && startTime !== endTime ? (
          <p className="text-muted-foreground -mt-2 text-sm">
            {formatDuration(shiftMinutes(startTime, endTime))} shift
            {overnight ? ', ending the next day' : ''}.
          </p>
        ) : null}
        <FormField
          control={form.control}
          name="graceMinutes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Grace period (minutes)</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={240}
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
              <FormDescription>
                Check-ins after the start plus this grace count as late.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="workingDays"
          render={({ field }) => (
            <FormItem>
              <fieldset className="space-y-2">
                <legend className="text-foreground text-sm font-medium">Working days</legend>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {WEEKDAY_OPTIONS.map((day) => {
                    const id = `working-day-${day.value}`;
                    const checked = field.value.includes(day.value);
                    return (
                      <div key={day.value} className="flex items-center gap-2">
                        <Checkbox
                          id={id}
                          checked={checked}
                          onCheckedChange={(next) => {
                            field.onChange(
                              next === true
                                ? [...field.value, day.value].sort((a, b) => a - b)
                                : field.value.filter((d) => d !== day.value),
                            );
                          }}
                        />
                        <Label htmlFor={id} className="font-normal">
                          <span aria-hidden>{day.short}</span>
                          <span className="sr-only">{day.long}</span>
                        </Label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="isDefault"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={schedule?.isDefault === true}
                />
              </FormControl>
              <div className="space-y-1">
                <FormLabel>Default schedule</FormLabel>
                <FormDescription>
                  {schedule?.isDefault
                    ? 'This is the default. Make another schedule the default to change it.'
                    : 'New employees get the default schedule. Only one schedule is the default.'}
                </FormDescription>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
      </FormDrawer>
    </Form>
  );
}
