'use client';

import {
  Button,
  Combobox,
  DateRangePicker,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  type ComboboxOption,
  type DateRange as PickerRange,
} from '@hrms/ui-web';
import { Search, X } from 'lucide-react';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { DEFAULT_DEBOUNCE_MS } from '../hooks/useDebounce';

export interface SearchInputProps {
  /** Committed value (usually `filters.q` from the URL). */
  value: string;
  /** Called with the trimmed text after typing pauses, on Enter, and on clear. */
  onChange: (value: string) => void;
  /** Also the accessible name. Default "Search". */
  placeholder?: string;
  delay?: number;
  className?: string;
}

/**
 * Search box that commits after a pause (default 300 ms), on Enter, or when cleared
 * (× button or Escape). External changes to `value` (e.g. "Clear filters") flow back in.
 */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
  delay = DEFAULT_DEBOUNCE_MS,
  className,
}: SearchInputProps) {
  const [text, setText] = useState(value);
  const [previousValue, setPreviousValue] = useState(value);
  const [emitted, setEmitted] = useState(value);

  // Adopt external changes (reset, back navigation) but not the echo of our own commits.
  if (value !== previousValue) {
    setPreviousValue(value);
    if (value !== emitted) setText(value);
  }

  const emit = useEffectEvent((next: string) => {
    setEmitted(next);
    onChange(next);
  });

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === value) return;
    const timer = setTimeout(() => {
      emit(trimmed);
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value, delay]);

  function commitNow(next: string) {
    setText(next);
    if (next.trim() !== value) {
      setEmitted(next.trim());
      onChange(next.trim());
    }
  }

  return (
    <div className={cn('relative w-full sm:w-64', className)}>
      <Search
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
      />
      <Input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
        onChange={(event) => {
          setText(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commitNow(text);
          } else if (event.key === 'Escape' && text !== '') {
            event.preventDefault();
            commitNow('');
          }
        }}
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm outline-none focus-visible:ring-2"
          onClick={() => {
            commitNow('');
          }}
        >
          <X aria-hidden className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

const ALL = '__all__';

export interface FilterOption<V extends string = string> {
  value: V;
  label: string;
}

export interface FilterSelectProps<V extends string> {
  /** Accessible name, and the "All …" option text. */
  label: string;
  value: V | undefined;
  options: readonly FilterOption<V>[];
  /** `undefined` when "All" is picked. */
  onChange: (value: V | undefined) => void;
  /** Text of the reset option. Default `All <label lowercased>`. */
  allLabel?: string;
  className?: string;
}

/** Single-choice filter (status, type…) with an "All" option. */
export function FilterSelect<V extends string>({
  label,
  value,
  options,
  onChange,
  allLabel,
  className,
}: FilterSelectProps<V>) {
  return (
    <Select
      value={value ?? ALL}
      onValueChange={(next) => {
        onChange(next === ALL ? undefined : (next as V));
      }}
    >
      <SelectTrigger aria-label={label} className={cn('w-full sm:w-44', className)}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel ?? `All ${label.toLowerCase()}`}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export interface FilterComboboxProps {
  label: string;
  value: string | undefined;
  options: readonly ComboboxOption[];
  onChange: (value: string | undefined) => void;
  searchPlaceholder?: string;
  className?: string;
}

/** Searchable single-choice filter (department, manager…). Picking the value again clears it. */
export function FilterCombobox({
  label,
  value,
  options,
  onChange,
  searchPlaceholder,
  className,
}: FilterComboboxProps) {
  return (
    <Combobox
      aria-label={label}
      placeholder={label}
      options={options}
      value={value ?? null}
      onValueChange={(next) => {
        onChange(next ?? undefined);
      }}
      className={cn('w-full sm:w-52', className)}
      {...(searchPlaceholder ? { searchPlaceholder } : {})}
    />
  );
}

/** Calendar-date range as `YYYY-MM-DD` strings (either end may be open). */
export interface IsoDateRangeValue {
  from?: string | undefined;
  to?: string | undefined;
}

function isoToLocalDate(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function localDateToIso(date: Date | undefined): string | undefined {
  if (!date) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface FilterDateRangeProps {
  label: string;
  value: IsoDateRangeValue;
  onChange: (value: IsoDateRangeValue) => void;
  className?: string;
}

/** Date-range filter on `YYYY-MM-DD` strings (store `from` / `to` as two text filters). */
export function FilterDateRange({ label, value, onChange, className }: FilterDateRangeProps) {
  const from = isoToLocalDate(value.from);
  const range: PickerRange | undefined = from ? { from, to: isoToLocalDate(value.to) } : undefined;
  return (
    <DateRangePicker
      aria-label={label}
      placeholder={label}
      value={range}
      onValueChange={(next) => {
        onChange({ from: localDateToIso(next?.from), to: localDateToIso(next?.to) });
      }}
      className={cn('w-full sm:w-64', className)}
    />
  );
}

export interface FilterBarProps {
  /** Debounced search box (omit for lists without search). */
  search?: SearchInputProps;
  /** Filter controls: FilterSelect, FilterCombobox, FilterDateRange or custom ones. */
  children?: ReactNode;
  /** Filters that differ from their defaults, usually `activeFilterCount`. */
  activeCount?: number;
  /** Shows "Clear filters" while `activeCount > 0`. Usually `reset`. */
  onClear?: () => void;
  /** Right-aligned extras (export button, view switch…). */
  actions?: ReactNode;
  className?: string;
}

/** Search + filter controls + "Clear filters (n)" above a list. Wraps on small screens. */
export function FilterBar({
  search,
  children,
  activeCount = 0,
  onClear,
  actions,
  className,
}: FilterBarProps) {
  return (
    <div
      role="search"
      className={cn('flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center', className)}
    >
      {search ? <SearchInput {...search} /> : null}
      {children}
      {onClear && activeCount > 0 ? (
        <Button variant="ghost" size="sm" onClick={onClear} className="self-start sm:self-auto">
          <X aria-hidden />
          Clear filters ({activeCount})
        </Button>
      ) : null}
      {actions ? <div className="flex items-center gap-2 sm:ml-auto">{actions}</div> : null}
    </div>
  );
}
