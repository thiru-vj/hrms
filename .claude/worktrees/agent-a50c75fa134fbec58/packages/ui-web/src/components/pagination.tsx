import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';
import { buttonVariants, type ButtonSize } from './button';

export function Pagination({ className, ...props }: ComponentProps<'nav'>) {
  return (
    <nav
      aria-label="pagination"
      data-slot="pagination"
      className={cn('mx-auto flex w-full justify-center', className)}
      {...props}
    />
  );
}

export function PaginationContent({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn('flex flex-row items-center gap-1', className)}
      {...props}
    />
  );
}

export function PaginationItem(props: ComponentProps<'li'>) {
  return <li data-slot="pagination-item" {...props} />;
}

export interface PaginationLinkProps extends ComponentProps<'a'> {
  isActive?: boolean;
  size?: ButtonSize;
  /** Render a framework link (e.g. Next.js <Link>) as the child. */
  asChild?: boolean;
}

export function PaginationLink({
  className,
  isActive = false,
  size = 'icon',
  asChild = false,
  ...props
}: PaginationLinkProps) {
  const Comp = asChild ? Slot.Root : 'a';
  return (
    <Comp
      aria-current={isActive ? 'page' : undefined}
      data-slot="pagination-link"
      data-active={isActive}
      className={cn(
        buttonVariants({ variant: isActive ? 'outline' : 'ghost', size }),
        isActive && 'border-primary text-primary',
        className,
      )}
      {...props}
    />
  );
}

export interface PaginationStepProps extends PaginationLinkProps {
  /** Visible text next to the chevron. */
  label?: string;
}

export function PaginationPrevious({
  className,
  label = 'Previous',
  ...props
}: PaginationStepProps) {
  return (
    <PaginationLink
      aria-label="Go to previous page"
      size="md"
      className={cn('gap-1 px-2.5 sm:pl-2.5', className)}
      {...props}
    >
      <ChevronLeft aria-hidden />
      <span className="hidden sm:block">{label}</span>
    </PaginationLink>
  );
}

export function PaginationNext({ className, label = 'Next', ...props }: PaginationStepProps) {
  return (
    <PaginationLink
      aria-label="Go to next page"
      size="md"
      className={cn('gap-1 px-2.5 sm:pr-2.5', className)}
      {...props}
    >
      <span className="hidden sm:block">{label}</span>
      <ChevronRight aria-hidden />
    </PaginationLink>
  );
}

export function PaginationEllipsis({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      aria-hidden
      data-slot="pagination-ellipsis"
      className={cn('text-muted-foreground flex size-9 items-center justify-center', className)}
      {...props}
    >
      <Ellipsis className="size-4" />
      <span className="sr-only">More pages</span>
    </span>
  );
}
