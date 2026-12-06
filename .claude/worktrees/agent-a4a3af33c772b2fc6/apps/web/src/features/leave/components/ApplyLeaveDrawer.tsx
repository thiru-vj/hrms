'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useApplyLeave, useLeavePreview, useLeaveTypes } from '@hrms/app-core';
import type { LeaveApplicationInput, LeavePreviewInput } from '@hrms/data-access';
import { LEAVE_SESSIONS } from '@hrms/domain';
import type { LeavePreview, LeaveSession } from '@hrms/domain';
import { addDays } from '@hrms/shared-utils';
import {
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
  Skeleton,
  Textarea,
  cn,
  toast,
} from '@hrms/ui-web';
import { leaveApplicationSchema, leavePreviewSchema } from '@hrms/validation';
import type { LeaveApplicationForm } from '@hrms/validation';
import { CircleAlert, Info } from 'lucide-react';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { useDebounce } from '@/shared/hooks';
import { useViewerClock } from '../hooks/useViewerClock';
import { SESSION_LABEL, formatLeaveDays } from '../leave-format';

export interface ApplyLeaveDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function PreviewPanel({
  preview,
  isFetching,
  error,
}: {
  preview: LeavePreview | undefined;
  isFetching: boolean;
  error: { message: string } | null;
}) {
  if (error && !preview) {
    return (
      <p role="alert" className="text-destructive-strong text-sm">
        {error.message}
      </p>
    );
  }
  if (!preview) {
    return (
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Info aria-hidden className="size-4" />
        Pick a leave type and dates to see how many days this takes.
      </p>
    );
  }
  return (
    <div
      className={cn('space-y-3', isFetching && 'opacity-60')}
      aria-busy={isFetching || undefined}
    >
      <dl className="grid grid-cols-3 gap-3">
        <div>
          <dt className="text-muted-foreground text-xs">Days</dt>
          <dd
            className="text-foreground text-lg font-semibold tabular-nums"
            data-testid="preview-days"
          >
            {formatLeaveDays(preview.days)}
          </dd>
        </div>
        {preview.requiresBalance ? (
          <>
            <div>
              <dt className="text-muted-foreground text-xs">Balance now</dt>
              <dd className="text-foreground text-lg font-semibold tabular-nums">
                {preview.balanceBefore}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">After this leave</dt>
              <dd
                className={cn(
                  'text-lg font-semibold tabular-nums',
                  (preview.balanceAfter ?? 0) < 0 ? 'text-destructive-strong' : 'text-foreground',
                )}
                data-testid="preview-after"
              >
                {preview.balanceAfter}
              </dd>
            </div>
          </>
        ) : (
          <div className="col-span-2">
            <dt className="text-muted-foreground text-xs">Balance</dt>
            <dd className="text-foreground text-sm">Not tracked for this type</dd>
          </div>
        )}
      </dl>
      {preview.warnings.length > 0 ? (
        <ul className="space-y-1" aria-label="Warnings">
          {preview.warnings.map((w) => (
            <li
              key={w.code}
              className={cn(
                'flex items-start gap-2 text-sm',
                w.blocking ? 'text-destructive-strong' : 'text-muted-foreground',
              )}
            >
              {w.blocking ? (
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              ) : (
                <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
              )}
              <span>
                {w.blocking ? <span className="sr-only">Blocking: </span> : null}
                {w.message}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function SessionSelect({
  value,
  onChange,
  options,
  id,
}: {
  value: LeaveSession;
  onChange: (v: LeaveSession) => void;
  options: readonly LeaveSession[];
  id?: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        onChange(v as LeaveSession);
      }}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((s) => (
          <SelectItem key={s} value={s}>
            {SESSION_LABEL[s]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Apply-leave drawer with a live preview (LeaveApplyForm, doc 08). */
export function ApplyLeaveDrawer({ open, onOpenChange }: ApplyLeaveDrawerProps) {
  const { today } = useViewerClock();
  const types = useLeaveTypes();
  const apply = useApplyLeave();
  const firstDay = addDays(today, 1);
  const form = useForm<LeaveApplicationForm, unknown, LeaveApplicationInput>({
    resolver: zodResolver(leaveApplicationSchema),
    defaultValues: {
      leaveTypeId: '',
      startDate: firstDay,
      endDate: firstDay,
      startSession: 'FULL',
      endSession: 'FULL',
      reason: '',
    },
  });
  const handleServerError = useServerFormErrors(form);
  const values = useWatch({ control: form.control });
  const sameDay = values.startDate === values.endDate;

  const candidate = useMemo<LeavePreviewInput | null>(() => {
    const parsed = leavePreviewSchema.safeParse({
      leaveTypeId: values.leaveTypeId,
      startDate: values.startDate,
      endDate: values.endDate,
      startSession: values.startSession,
      endSession: sameDay ? values.startSession : values.endSession,
    });
    return parsed.success ? parsed.data : null;
  }, [
    values.leaveTypeId,
    values.startDate,
    values.endDate,
    values.startSession,
    values.endSession,
    sameDay,
  ]);
  const debounced = useDebounce(candidate, 250);
  const preview = useLeavePreview(open ? debounced : null);
  const shownPreview = candidate ? preview.data : undefined;
  const selectedType = types.data?.find((t) => t.id === values.leaveTypeId);
  const allowHalf = selectedType?.allowHalfDay ?? true;
  const startOptions: readonly LeaveSession[] = !allowHalf
    ? ['FULL']
    : sameDay
      ? LEAVE_SESSIONS
      : ['FULL', 'SECOND_HALF'];
  const endOptions: readonly LeaveSession[] = allowHalf ? ['FULL', 'FIRST_HALF'] : ['FULL'];
  const rootError = (form.formState.errors.root as { server?: { message?: string } } | undefined)
    ?.server?.message;

  function close(next: boolean) {
    if (!next) form.reset();
    onOpenChange(next);
  }

  const onSubmit = async (input: LeaveApplicationInput) => {
    const span = sameDay ? { ...input, endSession: input.startSession } : input;
    try {
      const request = await apply.mutateAsync(span);
      toast.success('Leave request submitted', {
        description: `${request.leaveType.name}, ${formatLeaveDays(request.totalDays)}. Your approver has been notified.`,
      });
      close(false);
    } catch (error) {
      handleServerError(error);
    }
  };

  return (
    <Form {...form}>
      <FormDrawer
        open={open}
        onOpenChange={close}
        title="Apply for leave"
        description="Weekends and holidays inside the range are not counted."
        onSubmit={form.handleSubmit(onSubmit)}
        isDirty={form.formState.isDirty}
        isPending={apply.isPending}
        submitLabel="Submit request"
        submitDisabled={shownPreview?.canSubmit === false}
      >
        <FormField
          control={form.control}
          name="leaveTypeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Leave type</FormLabel>
              {types.isLoading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    const t = types.data?.find((x) => x.id === v);
                    if (t && !t.allowHalfDay) {
                      form.setValue('startSession', 'FULL');
                      form.setValue('endSession', 'FULL');
                    }
                  }}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose a leave type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {(types.data ?? []).map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>From</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    onChange={(e) => {
                      field.onChange(e);
                      const end = form.getValues('endDate');
                      if (e.target.value && (!end || end < e.target.value)) {
                        form.setValue('endDate', e.target.value);
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>To</FormLabel>
                <FormControl>
                  <Input type="date" min={values.startDate} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="startSession"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{sameDay ? 'Session' : 'First day'}</FormLabel>
                <SessionSelect
                  value={startOptions.includes(field.value) ? field.value : 'FULL'}
                  onChange={field.onChange}
                  options={startOptions}
                />
                <FormMessage />
              </FormItem>
            )}
          />
          {sameDay ? null : (
            <FormField
              control={form.control}
              name="endSession"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Last day</FormLabel>
                  <SessionSelect
                    value={endOptions.includes(field.value) ? field.value : 'FULL'}
                    onChange={field.onChange}
                    options={endOptions}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>
        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Reason</FormLabel>
              <FormControl>
                <Textarea rows={3} placeholder="A short note for your approver" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <section
          aria-label="Preview"
          aria-live="polite"
          className="border-border bg-surface rounded-lg border p-4"
        >
          <PreviewPanel
            preview={shownPreview}
            isFetching={preview.isFetching}
            error={candidate ? preview.error : null}
          />
        </section>
        {rootError ? (
          <p role="alert" className="text-destructive-strong text-sm">
            {rootError}
          </p>
        ) : null}
      </FormDrawer>
    </Form>
  );
}
