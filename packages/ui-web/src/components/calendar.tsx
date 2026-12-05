import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { useEffect, useRef, type ComponentProps } from 'react';
import { DayPicker, type ChevronProps, type DayButtonProps } from 'react-day-picker';
import { cn } from '../lib/cn';
import { buttonVariants } from './button';

export type CalendarProps = ComponentProps<typeof DayPicker>;

function CalendarChevron({ orientation, className }: ChevronProps) {
  const Icon =
    orientation === 'left'
      ? ChevronLeft
      : orientation === 'right'
        ? ChevronRight
        : orientation === 'up'
          ? ChevronUp
          : ChevronDown;
  return <Icon className={cn('size-4', className)} aria-hidden />;
}

function CalendarDayButton({ className, day: _day, modifiers, ...props }: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  // DayPicker moves keyboard focus through its modifiers; a custom button must follow it.
  useEffect(() => {
    if (modifiers.focused === true) ref.current?.focus();
  }, [modifiers.focused]);

  const is = (name: string) => modifiers[name] === true;
  const isRangePart = is('range_start') || is('range_end') || is('range_middle');
  return (
    <button
      ref={ref}
      data-slot="calendar-day-button"
      data-today={is('today') || undefined}
      data-selected-single={(is('selected') && !isRangePart) || undefined}
      data-range-start={is('range_start') || undefined}
      data-range-end={is('range_end') || undefined}
      data-range-middle={is('range_middle') || undefined}
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        'size-9 font-normal tabular-nums',
        'data-[today]:text-primary data-[today]:font-semibold',
        'data-[selected-single]:bg-primary data-[selected-single]:text-primary-foreground data-[selected-single]:hover:bg-primary-hover',
        'data-[range-start]:bg-primary data-[range-start]:text-primary-foreground data-[range-start]:hover:bg-primary-hover',
        'data-[range-end]:bg-primary data-[range-end]:text-primary-foreground data-[range-end]:hover:bg-primary-hover',
        'data-[range-middle]:bg-primary-soft data-[range-middle]:text-foreground data-[range-middle]:rounded-none',
        className,
      )}
      {...props}
    />
  );
}

/** Token-themed react-day-picker. Supports single, multiple and range modes. */
export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  components,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      data-slot="calendar"
      showOutsideDays={showOutsideDays}
      className={cn('bg-surface text-foreground w-fit p-3', className)}
      classNames={{
        months: 'relative flex flex-col gap-4 sm:flex-row',
        month: 'flex w-full flex-col gap-4',
        nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
        button_previous: cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-8'),
        button_next: cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-8'),
        month_caption: 'flex h-8 items-center justify-center px-8',
        caption_label: 'text-base font-medium',
        dropdowns: 'flex items-center gap-1 text-base font-medium',
        dropdown_root: 'relative rounded-md border border-input',
        dropdown: 'absolute inset-0 opacity-0',
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'w-9 text-xs font-normal text-muted-foreground',
        week: 'mt-1 flex w-full',
        week_number: 'w-9 text-xs text-muted-foreground',
        day: 'relative p-0 text-center',
        range_start: 'rounded-l-md bg-primary-soft',
        range_middle: 'bg-primary-soft',
        range_end: 'rounded-r-md bg-primary-soft',
        outside: 'text-muted-foreground',
        disabled: 'opacity-50',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: CalendarChevron,
        DayButton: CalendarDayButton,
        ...components,
      }}
      {...props}
    />
  );
}
