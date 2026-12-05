import { CalendarDays } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import type { DateRange, Matcher } from 'react-day-picker';
import { cn } from '../lib/cn';
import { fieldBase, focusRing } from '../lib/styles';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export type { DateRange } from 'react-day-picker';

type TriggerProps = Omit<
  ComponentProps<'button'>,
  'value' | 'defaultValue' | 'onChange' | 'children'
>;

interface PickerBaseProps extends TriggerProps {
  placeholder?: string;
  /** BCP 47 locale for the trigger label. Defaults to the runtime locale. */
  locale?: string;
  /** Intl options for the trigger label. Default `{ dateStyle: 'medium' }`. */
  formatOptions?: Intl.DateTimeFormatOptions;
  /** Days that cannot be picked (react-day-picker matchers). */
  disabledDates?: Matcher | Matcher[];
  /** First and last navigable months. */
  startMonth?: Date;
  endMonth?: Date;
}

function formatDate(date: Date, locale?: string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, options ?? { dateStyle: 'medium' }).format(date);
}

const triggerClasses = cn(
  fieldBase,
  focusRing,
  'flex h-9 items-center justify-start gap-2 px-3 py-1 text-left font-normal',
);

export interface DatePickerProps extends PickerBaseProps {
  value?: Date | undefined;
  onValueChange?: (date: Date | undefined) => void;
}

/** Single date in a popover. Extra props go to the trigger (works inside FormControl). */
export function DatePicker({
  value,
  onValueChange,
  placeholder = 'Pick a date',
  locale,
  formatOptions,
  disabledDates,
  startMonth,
  endMonth,
  className,
  ...triggerProps
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-slot="date-picker-trigger"
          className={cn(triggerClasses, !value && 'text-muted-foreground', className)}
          {...triggerProps}
        >
          <CalendarDays className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className="truncate">
            {value ? formatDate(value, locale, formatOptions) : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          {...(value !== undefined && { defaultMonth: value })}
          onSelect={(date) => {
            onValueChange?.(date);
            setOpen(false);
          }}
          {...(disabledDates !== undefined && { disabled: disabledDates })}
          {...(startMonth !== undefined && { startMonth })}
          {...(endMonth !== undefined && { endMonth })}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

export interface DateRangePickerProps extends PickerBaseProps {
  value?: DateRange | undefined;
  onValueChange?: (range: DateRange | undefined) => void;
  /** Months shown side by side. Default 2. */
  numberOfMonths?: number;
}

/** Date range (from / to) in a popover. */
export function DateRangePicker({
  value,
  onValueChange,
  placeholder = 'Pick a date range',
  locale,
  formatOptions,
  disabledDates,
  startMonth,
  endMonth,
  numberOfMonths = 2,
  className,
  ...triggerProps
}: DateRangePickerProps) {
  const from = value?.from;
  const to = value?.to;
  let label = placeholder;
  if (from) {
    label = to
      ? `${formatDate(from, locale, formatOptions)} â€“ ${formatDate(to, locale, formatOptions)}`
      : formatDate(from, locale, formatOptions);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-slot="date-range-picker-trigger"
          className={cn(triggerClasses, !from && 'text-muted-foreground', className)}
          {...triggerProps}
        >
          <CalendarDays className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={value}
          {...(from !== undefined && { defaultMonth: from })}
          onSelect={(range) => {
            onValueChange?.(range);
          }}
          numberOfMonths={numberOfMonths}
          {...(disabledDates !== undefined && { disabled: disabledDates })}
          {...(startMonth !== undefined && { startMonth })}
          {...(endMonth !== undefined && { endMonth })}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
