'use client';

import { useEmployeeLookups, useEmployees, useLeaveTypes } from '@hrms/app-core';
import type { IsoDate } from '@hrms/domain';
import {
  DatePicker,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@hrms/ui-web';
import { useMemo } from 'react';
import { FilterCombobox, FilterSelect } from '@/shared/components';

/** Filter controls shared by the report views. Options come from existing app-core hooks. */

interface IdFilterProps {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}

export function DepartmentFilter({ value, onChange }: IdFilterProps) {
  const lookups = useEmployeeLookups();
  const options = useMemo(
    () => (lookups.data?.departments ?? []).map((d) => ({ value: d.id, label: d.name })),
    [lookups.data],
  );
  return (
    <FilterCombobox
      label="Department"
      searchPlaceholder="Search departments"
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}

export function DesignationFilter({ value, onChange }: IdFilterProps) {
  const lookups = useEmployeeLookups();
  const options = useMemo(
    () => (lookups.data?.designations ?? []).map((d) => ({ value: d.id, label: d.title })),
    [lookups.data],
  );
  return (
    <FilterCombobox
      label="Designation"
      searchPlaceholder="Search designations"
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}

/** Employees the caller can see (direct reports for managers), first 100 by name. */
export function EmployeeFilter({ value, onChange }: IdFilterProps) {
  const employees = useEmployees({ size: 100, sort: [{ field: 'lastName', direction: 'asc' }] });
  const options = useMemo(
    () =>
      (employees.data?.items ?? []).map((e) => ({
        value: e.id,
        label: `${e.fullName} (${e.employeeCode})`,
        keywords: [e.employeeCode],
      })),
    [employees.data],
  );
  return (
    <FilterCombobox
      label="Employee"
      searchPlaceholder="Search people"
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}

export function LeaveTypeFilter({ value, onChange }: IdFilterProps) {
  const types = useLeaveTypes();
  const options = useMemo(
    () => (types.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    [types.data],
  );
  return (
    <FilterSelect
      label="Leave type"
      allLabel="All leave types"
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}

/** A required choice (month, year): no "All" option. */
export function RequiredSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="w-full sm:w-44">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function isoToLocalDate(value: IsoDate): Date {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function localDateToIso(date: Date): IsoDate {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** One calendar date (`YYYY-MM-DD`). */
export function DateFilter({
  label,
  value,
  onChange,
}: {
  label: string;
  value: IsoDate;
  onChange: (value: IsoDate | undefined) => void;
}) {
  return (
    <DatePicker
      aria-label={label}
      placeholder={label}
      value={isoToLocalDate(value)}
      onValueChange={(date) => {
        onChange(date ? localDateToIso(date) : undefined);
      }}
      className="w-full sm:w-48"
    />
  );
}
