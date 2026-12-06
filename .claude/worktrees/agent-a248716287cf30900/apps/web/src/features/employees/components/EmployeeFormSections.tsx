'use client';

import { useEmployeeLookups, useEmployees } from '@hrms/app-core';
import type { EmployeeId } from '@hrms/domain';
import { ROLES } from '@hrms/domain';
import {
  Checkbox,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Label,
} from '@hrms/ui-web';
import { useFormContext } from 'react-hook-form';
import { roleLabel } from '@/lib/roles';
import { EMPLOYMENT_TYPE_OPTIONS, GENDER_OPTIONS } from '../lib/labels';
import type { EmployeeFormValues } from '../lib/employee-form';
import {
  AddressFields,
  ComboboxField,
  EmergencyContactFields,
  FormSection,
  SelectField,
  TextField,
} from './FormFields';

const ROLE_HELP: Record<(typeof ROLES)[number], string> = {
  ADMIN: 'Full access to people, settings and audit.',
  MANAGER: 'Approves leave and sees their team.',
  STAFF: 'Self-service: attendance, leave, profile.',
};

export interface EmployeeFormSectionsProps {
  /** Show the Reporting section (manager, schedule). */
  showReporting: boolean;
  /** Show the Access section (roles). */
  showAccess: boolean;
  /** The employee being edited: not offered as their own manager. */
  selfId?: EmployeeId;
  /** Work schedule can only be chosen when creating (schedules have their own screen). */
  allowSchedule: boolean;
}

/** Personal, Employment, Reporting and Access sections of the employee form. */
export function EmployeeFormSections({
  showReporting,
  showAccess,
  selfId,
  allowSchedule,
}: EmployeeFormSectionsProps) {
  const { control } = useFormContext<EmployeeFormValues>();
  const lookups = useEmployeeLookups();
  const managers = useEmployees(
    { status: 'ACTIVE', size: 100, sort: [{ field: 'lastName', direction: 'asc' }] },
    { enabled: showReporting },
  );

  const departmentOptions = (lookups.data?.departments ?? []).map((d) => ({
    value: d.id,
    label: d.name,
  }));
  const designationOptions = (lookups.data?.designations ?? []).map((d) => ({
    value: d.id,
    label: d.title,
  }));
  const scheduleOptions = (lookups.data?.schedules ?? []).map((s) => ({
    value: s.id,
    label: s.name,
  }));
  const managerOptions = (managers.data?.items ?? [])
    .filter((e) => e.id !== selfId)
    .map((e) => ({
      value: e.id,
      label: `${e.fullName} (${e.employeeCode})`,
      keywords: [e.employeeCode, e.workEmail],
    }));

  return (
    <div className="space-y-6">
      <FormSection title="Personal" description="Name, contact details and address.">
        <TextField name="firstName" label="First name" autoComplete="off" />
        <TextField name="lastName" label="Last name" autoComplete="off" />
        <TextField
          name="workEmail"
          label="Work email"
          type="email"
          autoComplete="off"
          description="Also the sign-in email. Must be unique."
        />
        <TextField name="personalEmail" label="Personal email" type="email" autoComplete="off" />
        <TextField name="phone" label="Phone" type="tel" autoComplete="off" />
        <TextField name="dateOfBirth" label="Date of birth" type="date" />
        <SelectField name="gender" label="Gender" options={GENDER_OPTIONS} noneLabel="Not set" />
        <div className="hidden sm:block" />
        <div className="text-muted-foreground text-sm sm:col-span-2">
          Address (optional: leave all address fields blank for none)
        </div>
        <AddressFields />
        <div className="text-muted-foreground text-sm sm:col-span-2">
          Emergency contact (optional)
        </div>
        <EmergencyContactFields />
      </FormSection>

      <FormSection title="Employment" description="Where they sit in the organization.">
        <SelectField
          name="departmentId"
          label="Department"
          options={departmentOptions}
          noneLabel="No department"
        />
        <SelectField
          name="designationId"
          label="Designation"
          options={designationOptions}
          noneLabel="No designation"
        />
        <SelectField
          name="employmentType"
          label="Employment type"
          options={EMPLOYMENT_TYPE_OPTIONS}
        />
        <TextField name="dateOfJoining" label="Date of joining" type="date" />
        <TextField
          name="timeZone"
          label="Time zone"
          placeholder="Organization default"
          description="IANA zone, e.g. Asia/Kolkata. Leave blank for the organization's."
          wide
        />
      </FormSection>

      {showReporting ? (
        <FormSection title="Reporting" description="Who they report to.">
          <ComboboxField
            name="reportingManagerId"
            label="Reporting manager"
            options={managerOptions}
            placeholder="No manager"
            searchPlaceholder="Search people…"
            description="Select the current manager again to clear it."
          />
          {allowSchedule ? (
            <SelectField
              name="workScheduleId"
              label="Work schedule"
              options={scheduleOptions}
              noneLabel="Organization default"
            />
          ) : null}
        </FormSection>
      ) : null}

      {showAccess ? (
        <FormSection title="Access" description="What they can do after signing in.">
          <FormField
            control={control}
            name="roles"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Roles</FormLabel>
                <FormControl>
                  <div role="group" aria-label="Roles" className="space-y-2">
                    {ROLES.map((role) => {
                      const id = `role-${role}`;
                      const checked = field.value.includes(role);
                      return (
                        <div key={role} className="flex items-start gap-2">
                          <Checkbox
                            id={id}
                            checked={checked}
                            onCheckedChange={(next) => {
                              field.onChange(
                                next === true
                                  ? ROLES.filter((r) => r === role || field.value.includes(r))
                                  : field.value.filter((r) => r !== role),
                              );
                            }}
                          />
                          <div className="grid gap-0.5">
                            <Label htmlFor={id}>{roleLabel(role)}</Label>
                            <span className="text-muted-foreground text-xs">{ROLE_HELP[role]}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </FormControl>
                <FormDescription>Choose at least one.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>
      ) : null}
    </div>
  );
}
