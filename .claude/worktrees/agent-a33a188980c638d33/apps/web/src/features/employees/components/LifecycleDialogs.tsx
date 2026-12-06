'use client';

import { useActivateEmployee, useCurrentUser, useDeactivateEmployee } from '@hrms/app-core';
import { AppError, toAppError } from '@hrms/data-access';
import type { EmployeeId, EmploymentStatus } from '@hrms/domain';
import { toIsoDate } from '@hrms/shared-utils';
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from '@hrms/ui-web';
import { employeeDeactivateSchema } from '@hrms/validation';
import { useId, useState } from 'react';
import { ConfirmDialog } from '@/shared/components';
import { EMPLOYMENT_STATUS_LABEL } from '../lib/labels';

/** What the lifecycle dialogs need to know about the employee. */
export interface LifecycleTarget {
  id: EmployeeId;
  fullName: string;
  version: number;
  employmentStatus: EmploymentStatus;
}

type ExitStatus = Exclude<EmploymentStatus, 'ACTIVE'>;

const EXIT_STATUS_HELP: Record<ExitStatus, string> = {
  ON_NOTICE: 'Keeps working and signing in until the exit date.',
  INACTIVE: 'Leaves now; sign-in is disabled.',
  TERMINATED: 'Employment ended now; sign-in is disabled.',
};

export interface DeactivateEmployeeDialogProps {
  employee: LifecycleTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Deactivate (on notice / inactive / terminated) with an exit date and a required reason. */
export function DeactivateEmployeeDialog({
  employee,
  open,
  onOpenChange,
}: DeactivateEmployeeDialogProps) {
  const timeZone = useCurrentUser()?.timeZone;
  const deactivate = useDeactivateEmployee();
  const statuses: ExitStatus[] =
    employee.employmentStatus === 'ON_NOTICE'
      ? ['INACTIVE', 'TERMINATED']
      : ['ON_NOTICE', 'INACTIVE', 'TERMINATED'];
  const [status, setStatus] = useState<ExitStatus>(statuses[1] ?? 'INACTIVE');
  const [exitDate, setExitDate] = useState(() => toIsoDate(new Date(), timeZone ?? 'UTC'));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const statusId = useId();
  const dateId = useId();
  const errorId = useId();

  async function confirm(reason: string) {
    setFieldError(null);
    const parsed = employeeDeactivateSchema.safeParse({
      exitDate,
      status,
      reason,
      version: employee.version,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues.find((i) => i.path[0] !== 'reason');
      setFieldError(issue?.message ?? 'Check the details and try again.');
      throw new AppError('validation', 'VALIDATION_ERROR');
    }
    try {
      await deactivate.mutateAsync({ id: employee.id, input: parsed.data });
    } catch (error) {
      const appError = toAppError(error);
      const message = appError.fieldErrors?.[0]?.message;
      if (message) setFieldError(message);
      throw appError;
    }
    toast.success(`${employee.fullName} is now ${EMPLOYMENT_STATUS_LABEL[status].toLowerCase()}`);
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Deactivate ${employee.fullName}?`}
      description="Their history stays; they disappear from active lists and pickers."
      confirmLabel="Deactivate"
      variant="destructive"
      reason={{ label: 'Reason', placeholder: 'Why is this employee leaving?' }}
      onConfirm={confirm}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={statusId}>New status</Label>
          <Select
            value={status}
            onValueChange={(next) => {
              setStatus(next as ExitStatus);
            }}
          >
            <SelectTrigger id={statusId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statuses.map((value) => (
                <SelectItem key={value} value={value}>
                  {EMPLOYMENT_STATUS_LABEL[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={dateId}>Exit date</Label>
          <Input
            id={dateId}
            type="date"
            required
            value={exitDate}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? errorId : undefined}
            onChange={(event) => {
              setExitDate(event.target.value);
              setFieldError(null);
            }}
          />
        </div>
        <p className="text-muted-foreground text-sm sm:col-span-2">{EXIT_STATUS_HELP[status]}</p>
        {fieldError ? (
          <p id={errorId} className="text-destructive-strong text-sm sm:col-span-2">
            {fieldError}
          </p>
        ) : null}
      </div>
    </ConfirmDialog>
  );
}

export interface ActivateEmployeeDialogProps {
  employee: LifecycleTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Reactivate an inactive / terminated / on-notice employee (clears the exit date). */
export function ActivateEmployeeDialog({
  employee,
  open,
  onOpenChange,
}: ActivateEmployeeDialogProps) {
  const activate = useActivateEmployee();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Reactivate ${employee.fullName}?`}
      description="They become active again, the exit date is cleared and sign-in is re-enabled."
      confirmLabel="Reactivate"
      onConfirm={async () => {
        await activate.mutateAsync({ id: employee.id, input: { version: employee.version } });
        toast.success(`${employee.fullName} is active again`);
      }}
    />
  );
}
