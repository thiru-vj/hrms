'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useApprovalPolicy, useCompanySettings, useUpdateCompanySettings } from '@hrms/app-core';
import { toAppError } from '@hrms/data-access';
import type { UpdateCompanySettingsInput } from '@hrms/data-access';
import type { ApproverType, CompanySettings, Weekday } from '@hrms/domain';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Combobox,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  toast,
} from '@hrms/ui-web';
import { companySettingsSchema, type CompanySettingsForm } from '@hrms/validation';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { LoadingState, PageHeader, QueryBoundary } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';
import { MONTHS, WEEKDAYS, describeDays, timeZoneOptions } from '../lib/options';

const FIELDS = [
  'name',
  'timeZone',
  'countryCode',
  'leaveYearStartMonth',
  'weekendDays',
  'weekStartsOn',
] as const;

const APPROVER_LABEL: Record<ApproverType, string> = {
  REPORTING_MANAGER: 'Reporting manager',
  ORG_ADMIN: 'Any administrator',
};

function toForm(settings: CompanySettings): CompanySettingsForm {
  return {
    name: settings.name,
    timeZone: settings.timeZone,
    countryCode: settings.countryCode,
    leaveYearStartMonth: settings.leaveYearStartMonth,
    weekendDays: [...settings.weekendDays],
    weekStartsOn: settings.weekStartsOn,
    version: settings.version,
  };
}

const sameDays = (a: readonly Weekday[], b: readonly Weekday[]) =>
  a.length === b.length && a.every((d) => b.includes(d));

function CompanySettingsForm({
  settings,
  onReload,
}: {
  settings: CompanySettings;
  onReload: () => Promise<CompanySettings | undefined>;
}) {
  const update = useUpdateCompanySettings();
  const [conflict, setConflict] = useState(false);
  const form = useForm<CompanySettingsForm, unknown, UpdateCompanySettingsInput>({
    resolver: zodResolver(companySettingsSchema),
    defaultValues: toForm(settings),
  });
  const handleServerError = useServerFormErrors(form, { fields: FIELDS });
  const rootError = form.formState.errors.root?.server?.message;
  const zones = useMemo(() => timeZoneOptions(settings.timeZone), [settings.timeZone]);
  const weekendDays = useWatch({ control: form.control, name: 'weekendDays' });
  const weekendChanged = !sameDays(weekendDays, settings.weekendDays);

  async function onSubmit(values: UpdateCompanySettingsInput) {
    setConflict(false);
    try {
      const saved = await update.mutateAsync(values);
      form.reset(toForm(saved));
      toast.success('Company settings saved');
    } catch (error) {
      if (toAppError(error).code === 'VERSION_CONFLICT') {
        setConflict(true);
        return;
      }
      handleServerError(error);
    }
  }

  async function reload() {
    const latest = await onReload();
    if (latest) form.reset(toForm(latest));
    setConflict(false);
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label="Company settings"
        className="max-w-3xl space-y-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        {conflict ? (
          <div
            role="alert"
            className="border-tertiary bg-tertiary-soft text-tertiary-strong flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm"
          >
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 flex-1">
              Someone else changed the company settings while you were editing. Reload to get the
              latest version (your unsaved edits will be replaced), then make your changes again.
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => void reload()}>
              <RefreshCw aria-hidden />
              Reload latest
            </Button>
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Organization</CardTitle>
            <CardDescription>Shown across the app and in exports.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Company name</FormLabel>
                  <FormControl>
                    <Input autoComplete="organization" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="timeZone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Time zone</FormLabel>
                  <FormControl>
                    <Combobox
                      options={zones}
                      value={field.value}
                      onValueChange={(next) => {
                        if (next) field.onChange(next);
                      }}
                      clearable={false}
                      searchPlaceholder="Search time zones…"
                      className="w-full"
                      onBlur={field.onBlur}
                    />
                  </FormControl>
                  <FormDescription>Default for employees without their own zone.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="countryCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country code</FormLabel>
                  <FormControl>
                    <Input
                      className="w-24 uppercase"
                      maxLength={2}
                      autoComplete="country"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>Two letters (ISO 3166-1), e.g. IN.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Calendar</CardTitle>
            <CardDescription>
              Weekend days are never counted as leave and never marked absent.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="leaveYearStartMonth"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Leave year starts in</FormLabel>
                  <Select
                    value={String(field.value)}
                    onValueChange={(next) => {
                      field.onChange(Number(next));
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full" onBlur={field.onBlur}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MONTHS.map((month, i) => (
                        <SelectItem key={month} value={String(i + 1)}>
                          {month}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>Balances reset and carry forward at this month.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="weekStartsOn"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Weeks start on</FormLabel>
                  <Select
                    value={String(field.value)}
                    onValueChange={(next) => {
                      field.onChange(Number(next));
                    }}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full" onBlur={field.onBlur}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {WEEKDAYS.map((day) => (
                        <SelectItem key={day.value} value={String(day.value)}>
                          {day.long}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>The first column of calendars.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="weekendDays"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <fieldset className="space-y-2">
                    <legend className="text-foreground text-sm font-medium">Weekend days</legend>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {WEEKDAYS.map((day) => {
                        const id = `weekend-day-${day.value}`;
                        return (
                          <div key={day.value} className="flex items-center gap-2">
                            <Checkbox
                              id={id}
                              checked={field.value.includes(day.value)}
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
                  {weekendChanged ? (
                    <p role="status" className="text-tertiary-strong text-sm">
                      Changing the weekend (now {describeDays(settings.weekendDays)}) changes leave
                      day counts and attendance (working days, absences) from the next calculation.
                      Leave already approved keeps its deducted days.
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {rootError ? (
          <p role="alert" className="text-destructive-strong text-sm">
            {rootError}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!form.formState.isDirty || update.isPending}
            onClick={() => {
              form.reset(toForm(settings));
            }}
          >
            Discard changes
          </Button>
          <Button
            type="submit"
            disabled={update.isPending}
            aria-busy={update.isPending || undefined}
          >
            {update.isPending ? <Spinner size="sm" label="Saving" /> : null}
            Save settings
          </Button>
        </div>
      </form>
    </Form>
  );
}

function ApprovalPolicyCard() {
  const policy = useApprovalPolicy();
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle className="text-base">Leave approval chain</CardTitle>
        <CardDescription>
          Read-only in this version. Steps without an approver (no manager) are skipped.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QueryBoundary query={policy} loading={<LoadingState label="Loading policy" lines={1} />}>
          {(p) => (
            <ol className="text-foreground list-inside list-decimal space-y-1 text-sm">
              {p.steps.map((step, i) => (
                <li key={`${step}-${String(i)}`}>{APPROVER_LABEL[step]}</li>
              ))}
            </ol>
          )}
        </QueryBoundary>
      </CardContent>
    </Card>
  );
}

/** `/settings/company` (admin): name, zone, leave year, weekend and calendar start. */
export function CompanySettingsPage() {
  const query = useCompanySettings();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Company settings"
        description="Organization details, the leave year and the working week."
      />
      <QueryBoundary query={query} loading={<LoadingState label="Loading settings" lines={8} />}>
        {(settings) => (
          <CompanySettingsForm
            settings={settings}
            onReload={async () => (await query.refetch()).data}
          />
        )}
      </QueryBoundary>
      <ApprovalPolicyCard />
    </div>
  );
}
