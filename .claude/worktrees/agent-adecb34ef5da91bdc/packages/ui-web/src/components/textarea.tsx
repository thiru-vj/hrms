import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';
import { fieldBase, focusRing } from '../lib/styles';

export type TextareaProps = ComponentProps<'textarea'>;

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldBase, focusRing, 'flex min-h-20 px-3 py-2', className)}
      {...props}
    />
  );
}
