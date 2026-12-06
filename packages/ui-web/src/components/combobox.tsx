import { Check, ChevronsUpDown } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { cn } from '../lib/cn';
import { fieldBase, focusRing } from '../lib/styles';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from './command';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export interface ComboboxOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** Extra search terms (e.g. an employee code). */
  keywords?: string[];
}

export interface ComboboxProps extends Omit<
  ComponentProps<'button'>,
  'value' | 'defaultValue' | 'onChange' | 'children'
> {
  options: readonly ComboboxOption[];
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Selecting the current option again clears the value. Default true. */
  clearable?: boolean;
  /** Class for the popover panel. */
  contentClassName?: string;
}

/**
 * Searchable single select (cmdk in a popover). Extra props go to the trigger button,
 * so it works inside `<FormControl>` (id, aria-invalid, aria-describedby).
 */
export function Combobox({
  options,
  value = null,
  onValueChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No results.',
  clearable = true,
  className,
  contentClassName,
  disabled,
  ...triggerProps
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          data-slot="combobox-trigger"
          disabled={disabled}
          className={cn(
            fieldBase,
            focusRing,
            'flex h-9 items-center justify-between gap-2 px-3 py-1 text-left',
            !selected && 'text-muted-foreground',
            className,
          )}
          {...triggerProps}
        >
          <span className="truncate">{selected ? selected.label : placeholder}</span>
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className={cn('w-(--radix-popover-trigger-width) min-w-48 p-0', contentClassName)}
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={`${option.label} ${option.value}`}
                  keywords={option.keywords ?? []}
                  disabled={option.disabled ?? false}
                  onSelect={() => {
                    const next = clearable && option.value === value ? null : option.value;
                    onValueChange?.(next);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      'text-primary size-4',
                      option.value === value ? 'opacity-100' : 'opacity-0',
                    )}
                    aria-hidden
                  />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
