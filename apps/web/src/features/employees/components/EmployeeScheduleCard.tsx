'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAssignSchedule, useCan, useScheduleAssignments, useSchedules } from '@hrms/app-core';
import type { AssignScheduleInput } from '@hrms/data-access';
import type { Employee, IsoDate, ScheduleAssignment } from '@hrms/domain';
import { formatDate, instantToZonedDate } from '@hrms/shared-utils';
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
  toast,
} from '@hrms/ui-web';
import { assignScheduleSchema } from '@hrms/validation';
import { CalendarClock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { FormDrawer, LoadingState, QueryBoundary } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';

type AssignForm = z.input<typeof assignScheduleSchema>;

const date = (value: IsoDate) => formatDate(value, { style: 'medium' });

function isCurrent(a: ScheduleAssignment, today: IsoDate): boolean {
  return a.effectiveFrom <= today && (a.effectiveTo === null || a.effectiveTo >= today);
}

function defaultsFor(employee: Employee, today: IsoDate): AssignForm {
  return { scheduleId: employee.workSchedule?.id ?? '', effectiveFrom: today };
}

function AssignScheduleDrawer({
  open,
  onOpenChange,
  employee,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee;
  today: IsoDate;
}) {
  const schedules = useSchedules();
  const assign = useAssignSchedule();
  const form = useForm<AssignForm, unknown, AssignScheduleInput>({
    resolver: zodResolver(assignScheduleSchema),
    defaultValues: defaultsFor(employee, today),
  });
  const handleServerError = useServerFormErrors(form, {
    fields: ['scheduleId', 'effectiveFrom'],
  });
  const rootError = form.formState.errors.root?.server?.message;

  useEffect(() => {
    if (open) form.reset(defaultsFor(employee, today));
  }, [open, employee, today, form]);

  async function onValid(values: AssignScheduleInput) {
    try {
      const saved = await assign.mutateAsync({ employeeId: employee.id, input: values });
      toast.success(
        `${employee.firstName} moves to ${saved.schedule.name} on ${date(saved.effectiveFrom)}`,
      );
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
        title={`Assign a schedule to ${employee.firstName}`}
        description="The current schedule ends the day before the new one starts."
        submitLabel="Assign"
        isDirty={form.formState.isDirty}
        isPending={assign.isPending}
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
          name="scheduleId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Schedule</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full" onBlur={field.onBlur}>
                    <SelectValue placeholder="Choose a schedule" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {(schedules.data ?? []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.startTime}–{s.endTime})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="effectiveFrom"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Effective from</FormLabel>
              <FormControl>
                <Input type="date" className="w-44" {...field} />
              </FormControl>
              <FormDescription>Attendance from this day uses the new hours.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </FormDrawer>
    </Form>
  );
}

/** Work schedule history of an employee; admins (`schedule:manage`) assign a new one. */
export function EmployeeScheduleCard({ employee }: { employee: Employee }) {
  const can = useCan();
  const canAssign = can('schedule:manage');
  const assignments = useScheduleAssignments(employee.id);
  const [open, setOpen] = useState(false);
  const today = instantToZonedDate(new Date(), employee.effectiveTimeZone);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Work schedule</CardTitle>
        <CardDescription>
          Now: {employee.workSchedule?.name ?? 'Organization default'}
        </CardDescription>
        {canAssign ? (
          <CardAction>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setOpen(true);
              }}
            >
              <CalendarClock aria-hidden />
              Assign schedule
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <QueryBoundary
          query={assignments}
          loading={<LoadingState label="Loading schedule history" lines={2} />}
          isEmpty={(rows) => rows.length === 0}
          empty={
            <p className="text-muted-foreground text-sm">
              No dated assignments: the organization default applies.
            </p>
          }
        >
          {(rows) => (
            <ul className="divide-border divide-y" aria-label="Schedule history">
              {rows.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-foreground text-sm font-medium">{a.schedule.name}</span>
                  <span className="text-muted-foreground flex items-center gap-2 text-sm tabular-nums">
                    {date(a.effectiveFrom)} – {a.effectiveTo ? date(a.effectiveTo) : 'open-ended'}
                    {isCurrent(a, today) ? (
                      <Badge tone="success">Current</Badge>
                    ) : a.effectiveFrom > today ? (
                      <Badge tone="warning">Upcoming</Badge>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </QueryBoundary>
      </CardContent>
      {canAssign ? (
        <AssignScheduleDrawer
          open={open}
          onOpenChange={setOpen}
          employee={employee}
          today={today}
        />
      ) : null}
    </Card>
  );
}
