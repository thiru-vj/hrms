import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';
import { fieldBase, focusRing } from '../lib/styles';

export type InputProps = ComponentProps<'input'>;

export function Input({ className, type = 'text', ...props }: InputProps) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        fieldBase,
        focusRing,
        'flex h-9 px-3 py-1',
        'file:text-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium',
        className,
      )}
      {...props}
    />
  );
}
