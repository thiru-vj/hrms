'use client';

import { useDepartmentHeadCandidates } from '@hrms/app-core';
import type { EmployeeRef } from '@hrms/domain';
import { Combobox, type ComboboxOption, type ComboboxProps } from '@hrms/ui-web';
import { useMemo } from 'react';

/** Enough for the demo organization; the picker searches the loaded list. */
const CANDIDATE_LIMIT = 100;
const NO_FILTER = { limit: CANDIDATE_LIMIT };

export interface HeadPickerProps extends Omit<
  ComboboxProps,
  'options' | 'value' | 'onValueChange'
> {
  value: string | null;
  onChange: (employeeId: string | null) => void;
  /** The current head, kept as an option even when no longer a candidate (inactive). */
  current?: EmployeeRef | null;
}

/**
 * Employee picker for the department head: active employees from
 * `departments.headCandidates` (admin only). Clearing the selection removes the head.
 */
export function HeadPicker({ value, onChange, current, ...props }: HeadPickerProps) {
  const candidates = useDepartmentHeadCandidates(NO_FILTER);
  const options = useMemo<ComboboxOption[]>(() => {
    const list = (candidates.data ?? []).map((e) => ({
      value: e.id,
      label: `${e.fullName} (${e.employeeCode})`,
      keywords: [e.employeeCode, e.fullName],
    }));
    if (current && !list.some((o) => o.value === current.id)) {
      list.unshift({
        value: current.id,
        label: `${current.fullName} (inactive)`,
        keywords: [current.employeeCode, current.fullName],
      });
    }
    return list;
  }, [candidates.data, current]);

  return (
    <Combobox
      options={options}
      value={value}
      onValueChange={onChange}
      placeholder={candidates.isPending ? 'Loading employees…' : 'No head'}
      searchPlaceholder="Search name or code"
      emptyText={candidates.isError ? 'Could not load employees.' : 'No matching employees.'}
      {...props}
    />
  );
}
