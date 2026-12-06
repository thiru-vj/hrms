import { Avatar as AvatarPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

/** "Ada Lovelace" → "AL"; "cher" → "C"; empty → "?". */
export function getInitials(name: string, max = 2): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const picked = parts.length > max ? [parts[0], parts[parts.length - 1]] : parts;
  return picked
    .map((part) => (part ? Array.from(part)[0] : ''))
    .join('')
    .toUpperCase();
}

export function Avatar({ className, ...props }: ComponentProps<typeof AvatarPrimitive.Root>) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn('relative flex size-9 shrink-0 overflow-hidden rounded-full', className)}
      {...props}
    />
  );
}

export function AvatarImage({ className, ...props }: ComponentProps<typeof AvatarPrimitive.Image>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn('aspect-square size-full object-cover', className)}
      {...props}
    />
  );
}

export interface AvatarFallbackProps extends ComponentProps<typeof AvatarPrimitive.Fallback> {
  /** Full name; its initials are shown when no children are given. */
  name?: string;
}

export function AvatarFallback({ className, name, children, ...props }: AvatarFallbackProps) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        'bg-primary-soft text-primary flex size-full items-center justify-center rounded-full text-sm font-medium',
        className,
      )}
      {...(name !== undefined && { 'aria-label': name, title: name })}
      {...props}
    >
      {children ?? (name !== undefined ? getInitials(name) : null)}
    </AvatarPrimitive.Fallback>
  );
}
