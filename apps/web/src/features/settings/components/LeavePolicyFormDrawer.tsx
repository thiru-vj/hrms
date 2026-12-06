'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateLeavePolicy, useUpdateLeavePolicy } from '@hrms/app-core';
import { toAppError } from '@hrms/data-access';
import type { CreateLeavePolicyInput } from '@hrms/data-access';
import { ACCRUAL_METHODS } from '@hrms/domain';
import type { IsoDate, LeavePolicy, LeaveType } from '@hrms/domain';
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
  Switch,
  toast,
} from '@hrms/ui-web';
import { leavePolicyFormSchema, type LeavePolicyForm } from '@hrms/validation';
import { useEffect, type ComponentProps } from 'react';
import { useForm } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { ACCRUAL_LABEL } from '../lib/options';

const FIELDS = [
  'leaveTypeId',
  'annualEntitlement',
  'accrualMethod',
  'carryForwardMax',
  'maxConsecutiveDays',
  'minNoticeDays',
  'allowNegativeBalance',
  'countHolidaysAndWeekends',
  'effectiveFrom',
] as const;

function defaultsFor(policy: LeavePolicy | null, today: IsoDate): LeavePolicyForm {
  return {
    leaveTypeId: policy?.leaveType.id ?? '',
    annualEntitlement: policy?.annualEntitlement ?? 12,
    accrualMethod: policy?.accrualMethod ?? 'ANNUAL_UPFRONT',
    carryForwardMax: policy?.carryForwardMax ?? 0,
    maxConsecutiveDays: policy?.maxConsecutiveDays ?? null,
    minNoticeDays: policy?.minNoticeDays ?? 0,
    allowNegativeBalance: policy?.allowNegativeBalance ?? false,
    countHolidaysAndWeekends: policy?.countHolidaysAndWeekends ?? false,
    effectiveFrom: policy?.effectiveFrom ?? today,
  };
}

/** A number input for a numeric field (empty → NaN, which the schema rejects). */
function NumberInput({
  value,
  onValueChange,
  step = 1,
  ...props
}: Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type'> & {
  value: number;
  onValueChange: (value: number) => void;
}) {
  return (
    <Input
      {...props}
      type="number"
      inputMode="decimal"
      min={0}
      step={step}
      className="w-28"
      value={Number.isNaN(value) ? '' : value}
      onChange={(event) => {
        onValueChange(event.target.valueAsNumber);
      }}
    />
  );
}

export interface LeavePolicyFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this policy; `null` creates one. */
  policy: LeavePolicy | null;
  /** Types to choose from (active ones, plus the edited policy's type). */
  leaveTypes: readonly LeaveType[];
  today: IsoDate;
}

/** Create / edit a leave policy: entitlement, carry-forward, limits and day counting. */
export function LeavePolicyFormDrawer({
  open,
  onOpenChange,
  policy,
  leaveTypes,
  today,
}: LeavePolicyFormDrawerProps) {
  const create = useCreateLeavePolicy();
  const update = useUpdateLeavePolicy();
  const form = useForm<LeavePolicyForm, unknown, CreateLeavePolicyInput>({
    resolver: zodResolver(leavePolicyFormSchema),
    defaultValues: defaultsFor(policy, today),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;
  const typeOptions = leaveTypes.filter(
    (t) => t.status === 'ACTIVE' || t.id === policy?.leaveType.id,
  );

  useEffect(() => {
    if (open) form.reset(defaultsFor(policy, today));
  }, [open, policy, today, form]);

  async function onValid(values: CreateLeavePolicyInput) {
    try {
      const saved = policy
        ? await update.mutateAsync({ id: policy.id, input: { ...values, version: policy.version } })
        : await create.mutateAsync(values);
      toast.success(
        policy
          ? `Saved the ${saved.leaveType.name} policy`
          : `Created a ${saved.leaveType.name} policy`,
      );
      onOpenChange(false);
    } catch (error) {
      if (toAppError(error).code === 'VERSION_CONFLICT') {
        form.setError('root.server', {
          type: 'server',
          message:
            'Someone else changed this policy. Close the drawer and open it again to edit the latest version.',
        });
        return;
      }
      handleServerError(error);
    }
  }

  return (
    <Form {...form}>
      <FormDrawer
        open={open}
        onOpenChange={onOpenChange}
        title={policy ? `Edit ${policy.leaveType.name} policy` : 'New leave policy'}
        description="The policy in force on a date is the one with the latest start on or before it."
        submitLabel={policy ? 'Save' : 'Create'}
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
          name="leaveTypeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Leave type</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full" onBlur={field.onBlur}>
                    <SelectValue placeholder="Choose a leave type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {typeOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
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
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="annualEntitlement"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Days per year</FormLabel>
                <FormControl>
                  <NumberInput
                    step={0.5}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={field.value}
                    onValueChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="accrualMethod"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Accrual</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full" onBlur={field.onBlur}>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ACCRUAL_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {ACCRUAL_LABEL[m]}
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
            name="carryForwardMax"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Carry forward (max)</FormLabel>
                <FormControl>
                  <NumberInput
                    step={0.5}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={field.value}
                    onValueChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="minNoticeDays"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notice (days)</FormLabel>
                <FormControl>
                  <NumberInput
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={field.value}
                    onValueChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="maxConsecutiveDays"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Longest request (days)</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="w-28"
                  placeholder="No limit"
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value ?? ''}
                  onChange={(event) => {
                    field.onChange(event.target.value === '' ? null : event.target.valueAsNumber);
                  }}
                />
              </FormControl>
              <FormDescription>Leave empty for no limit.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="allowNegativeBalance"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
              <div className="space-y-1">
                <FormLabel>Allow a negative balance</FormLabel>
                <FormDescription>
                  Requests beyond the balance are allowed (advance leave).
                </FormDescription>
                <FormMessage />
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="countHolidaysAndWeekends"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3">
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
              <div className="space-y-1">
                <FormLabel>Count weekends and holidays</FormLabel>
                <FormDescription>
                  Every calendar day in the range counts (e.g. maternity leave).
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
