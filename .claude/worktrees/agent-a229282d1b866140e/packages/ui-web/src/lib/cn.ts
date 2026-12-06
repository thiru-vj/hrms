import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge must know our custom theme keys; otherwise it would treat
 * `text-base` (font size) and `text-primary-foreground` (color) as conflicting, or
 * fail to dedupe `shadow-sm` / `shadow-md`.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['xs', 'sm', 'base', 'md', 'lg', 'xl', '2xl', '3xl', '4xl'],
      radius: ['sm', 'md', 'lg', 'xl', 'full'],
      shadow: ['sm', 'md', 'lg'],
    },
  },
});

/** Merge class names; later Tailwind classes win over earlier conflicting ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
