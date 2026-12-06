'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateLeaveType, useUpdateLeaveType } from '@hrms/app-core';
import { toAppError } from '@hrms/data-access';
import type { CreateLeaveTypeInput } from '@hrms/data-access';
import type { LeaveType } from '@hrms/domain';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Switch,
  Textarea,
  toast,
} from '@hrms/ui-web';
import { leaveTypeFormSchema, type LeaveTypeForm } from '@hrms/validation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { FormDrawer } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';

const FIELDS = [
  'code',
  'name',
  'description',
  'isPaid',
  'requiresBalance',
  'allowHalfDay',
] as const;

function defaultsFor(type: LeaveType | null): LeaveTypeForm {
  return {
    code: type?.code ?? '',
    name: type?.name ?? '',
    description: type?.description ?? '',
    isPaid: type?.isPaid ?? true,
    requiresBalance: type?.requiresBalance ?? true,
    allowHalfDay: type?.allowHalfDay ?? true,
  };
}

const SWITCHES: readonly {
  name: 'isPaid' | 'requiresBalance' | 'allowHalfDay';
  label: string;
  description: string;
}[] = [
  { name: 'isPaid', label: 'Paid leave', description: 'Days off are paid.' },
  {
    name: 'requiresBalance',
    label: 'Tracks a balance',
    description: 'Requests need enough balance (unless the policy allows negative balances).',
  },
  {
    name: 'allowHalfDay',
    label: 'Half days allowed',
    description: 'Employees can take the first or second half of a day.',
  },
];

export interface LeaveTypeFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this type; `null` creates one. */
  leaveType: LeaveType | null;
}

/** Create / edit a leave type. */
export function LeaveTypeFormDrawer({ open, onOpenChange, leaveType }: LeaveTypeFormDrawerProps) {
  const create = useCreateLeaveType();
  const update = useUpdateLeaveType();
  const form = useForm<LeaveTypeForm, unknown, CreateLeaveTypeInput>({
    resolver: zodResolver(leaveTypeFormSchema),
    defaultValues: defaultsFor(leaveType),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;

  useEffect(() => {
    if (open) form.reset(defaultsFor(leaveType));
  }, [open, leaveType, form]);

  async function onValid(values: CreateLeaveTypeInput) {
    try {
      const saved = leaveType
        ? await update.mutateAsync({
            id: leaveType.id,
            input: { ...values, version: leaveType.version },
          })
        : await create.mutateAsync(values);
      toast.success(leaveType ? `Saved ${saved.name}` : `Created ${saved.name}`);
      onOpenChange(false);
    } catch (error) {
      if (toAppError(error).code === 'VERSION_CONFLICT') {
        form.setError('root.server', {
          type: 'server',
          message:
            'Someone else changed this leave type. Close the drawer and open it again to edit the latest version.',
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
        title={leaveType ? `Edit ${leaveType.name}` : 'New leave type'}
        description="Leave types are offered in the apply drawer; each one needs a policy."
        submitLabel={leaveType ? 'Save' : 'Create'}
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
        <div className="grid grid-cols-[8rem_1fr] gap-4">
          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Code</FormLabel>
                <FormControl>
                  <Input autoComplete="off" className="uppercase" placeholder="CASUAL" {...field} />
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
                  <Input autoComplete="off" placeholder="Casual leave" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  rows={3}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormDescription>Optional; shown to employees.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        {SWITCHES.map((item) => (
          <FormField
            key={item.name}
            control={form.control}
            name={item.name}
            render={({ field }) => (
              <FormItem className="flex items-start gap-3">
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
                <div className="space-y-1">
                  <FormLabel>{item.label}</FormLabel>
                  <FormDescription>{item.description}</FormDescription>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
        ))}
      </FormDrawer>
    </Form>
  );
}
