'use client';

import { formatNumber } from '@hrms/shared-utils';
import {
  Label,
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@hrms/ui-web';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useId } from 'react';

export interface DataTablePaginationProps {
  /** 0-based. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  pageSizeOptions: readonly number[];
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  disabled?: boolean;
}

type PageItem = number | 'start-ellipsis' | 'end-ellipsis';

/** First, last, and the current page ± 1, with ellipses (0-based). */
export function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const start = Math.max(1, Math.min(current - 1, total - 4));
  const end = Math.min(total - 2, Math.max(current + 1, 3));
  const items: PageItem[] = [0];
  if (start > 1) items.push('start-ellipsis');
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < total - 2) items.push('end-ellipsis');
  items.push(total - 1);
  return items;
}

/** "x–y of N" + rows-per-page select + page buttons, all driving server-side paging. */
export function DataTablePagination({
  page,
  size,
  totalElements,
  totalPages,
  pageSizeOptions,
  onPageChange,
  onSizeChange,
  disabled = false,
}: DataTablePaginationProps) {
  const sizeId = useId();
  const from = totalElements === 0 ? 0 : Math.min(page * size + 1, totalElements);
  const to = Math.min((page + 1) * size, totalElements);
  const lastPage = Math.max(totalPages - 1, 0);
  const sizes = pageSizeOptions.includes(size)
    ? pageSizeOptions
    : [...pageSizeOptions, size].sort((a, b) => a - b);

  return (
    <div className="flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <div className="flex items-center gap-2">
          <Label htmlFor={sizeId} className="text-muted-foreground text-sm font-normal">
            Rows per page
          </Label>
          <Select
            value={String(size)}
            onValueChange={(value) => {
              onSizeChange(Number(value));
            }}
            disabled={disabled}
          >
            <SelectTrigger id={sizeId} className="h-8 w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sizes.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p aria-live="polite" className="tabular-nums">
          {totalElements === 0
            ? '0 results'
            : `${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(totalElements)}`}
        </p>
      </div>

      {totalPages > 1 ? (
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationLink asChild size="md" className="gap-1 px-2.5">
                <button
                  type="button"
                  aria-label="Go to previous page"
                  disabled={disabled || page <= 0}
                  onClick={() => {
                    onPageChange(page - 1);
                  }}
                >
                  <ChevronLeft aria-hidden />
                  <span className="hidden sm:block">Previous</span>
                </button>
              </PaginationLink>
            </PaginationItem>
            {getPageItems(page, totalPages).map((item) =>
              typeof item === 'number' ? (
                <PaginationItem key={item} className="hidden sm:block">
                  <PaginationLink asChild isActive={item === page}>
                    <button
                      type="button"
                      aria-label={`Page ${item + 1}`}
                      disabled={disabled}
                      onClick={() => {
                        if (item !== page) onPageChange(item);
                      }}
                    >
                      {item + 1}
                    </button>
                  </PaginationLink>
                </PaginationItem>
              ) : (
                <PaginationItem key={item} className="hidden sm:block">
                  <PaginationEllipsis />
                </PaginationItem>
              ),
            )}
            <PaginationItem className="text-muted-foreground px-2 text-sm sm:hidden">
              {page + 1} / {totalPages}
            </PaginationItem>
            <PaginationItem>
              <PaginationLink asChild size="md" className="gap-1 px-2.5">
                <button
                  type="button"
                  aria-label="Go to next page"
                  disabled={disabled || page >= lastPage}
                  onClick={() => {
                    onPageChange(page + 1);
                  }}
                >
                  <span className="hidden sm:block">Next</span>
                  <ChevronRight aria-hidden />
                </button>
              </PaginationLink>
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  );
}
