'use client';

import { DEFAULT_PAGE_SIZE, type ListQuery, type Page, type SortSpec } from '@hrms/data-access';
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Skeleton,
  Spinner,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  cn,
} from '@hrms/ui-web';
import {
  useTable,
  type Column,
  type ColumnVisibilityState,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown, SearchX, Settings2 } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { PAGE_SIZE_OPTIONS } from '../../hooks/useUrlState';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { SELECT_COLUMN_ID, createSelectColumn } from './columns';
import { DataTablePagination } from './DataTablePagination';
import {
  dataTableFeatures,
  type DataTableColumnDef,
  type DataTableColumnMeta,
  type DataTableFeatures,
} from './types';

/** What DataTable reports when the user sorts, pages or changes the page size. */
export interface DataTableQueryChange<S extends string = string> {
  page: number;
  size: number;
  sort: SortSpec<S>[];
}

export interface DataTableProps<T extends RowData, S extends string = string> {
  /** Accessible name of the table (also its visually hidden caption). */
  label: string;
  /** The current page from the service; `undefined` while the first load is pending. */
  data: Page<T> | undefined;
  /** Keep this array stable (module scope or `useMemo`). */
  columns: readonly DataTableColumnDef<T>[];
  /** Current page / size / sort, usually `useListQueryState().query`. */
  query: ListQuery<S>;
  /** Sorting resets to the first page; usually `useListQueryState().setQuery`. */
  onQueryChange: (next: DataTableQueryChange<S>) => void;
  getRowId: (row: T) => string;
  /** First load: skeleton rows. */
  isLoading?: boolean;
  /** Background refetch (e.g. `keepPreviousData` page change): rows dim, spinner shows. */
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Replaces the default "No results" state. */
  empty?: ReactNode;
  /** Replaces the default ErrorState. */
  errorState?: ReactNode | ((error: unknown) => ReactNode);
  /** Shift-click adds sort keys. Default false. */
  enableMultiSort?: boolean;
  /** Adds a checkbox column. A function decides per row. Default false. */
  enableRowSelection?: boolean | ((row: T) => boolean);
  /** Controlled selection (row ids → true). Selection survives paging. */
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  /** Names a row for checkbox labels, e.g. `(e) => e.fullName`. */
  rowLabel?: (row: T) => string;
  /** Show the "Columns" menu. Default true. */
  enableColumnVisibility?: boolean;
  /** e.g. `{ email: false }` to hide a column at first. */
  initialColumnVisibility?: ColumnVisibilityState;
  /** Default 10 / 20 / 50 / 100. */
  pageSizeOptions?: readonly number[];
  /** Keep the first data column (and the checkbox) in view while scrolling sideways. */
  stickyFirstColumn?: boolean;
  /** Makes rows focusable and clickable (Enter / click). Arrow keys move between rows. */
  onRowClick?: (row: T) => void;
  /** Left side of the toolbar above the table (e.g. bulk actions). */
  toolbar?: ReactNode;
  /** Skeleton rows on first load. Default: the page size, at most 10. */
  skeletonRows?: number;
  className?: string;
}

const EMPTY_ROWS: never[] = [];

const ALIGN: Record<NonNullable<DataTableColumnMeta['align']>, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

function columnIdOf<T extends RowData>(def: DataTableColumnDef<T>): string | undefined {
  if (def.id) return def.id;
  if ('accessorKey' in def && typeof def.accessorKey === 'string') return def.accessorKey;
  return undefined;
}

function columnLabel(column: Column<DataTableFeatures, RowData>): string {
  const { header } = column.columnDef;
  return column.columnDef.meta?.label ?? (typeof header === 'string' ? header : column.id);
}

function SortIcon({ sorted }: { sorted: false | 'asc' | 'desc' }) {
  if (sorted === 'asc') return <ArrowUp aria-hidden className="size-3.5" />;
  if (sorted === 'desc') return <ArrowDown aria-hidden className="size-3.5" />;
  return <ChevronsUpDown aria-hidden className="text-muted-foreground size-3.5" />;
}

const INTERACTIVE =
  'a, button, input, select, textarea, label, [role="checkbox"], [role="menuitem"]';

/** Move focus to the previous / next focusable row (rows are tabbable when clickable). */
function focusSiblingRow(row: HTMLTableRowElement, direction: 1 | -1) {
  const sibling = direction === 1 ? row.nextElementSibling : row.previousElementSibling;
  if (sibling instanceof HTMLTableRowElement && sibling.tabIndex >= 0) sibling.focus();
}

/**
 * Server-driven table on TanStack Table v9 + ui-web Table: sorting and paging call
 * `onQueryChange` (wire it to the URL with `useListQueryState`), the service does the work.
 * Includes skeleton / empty / error states, a column menu, optional row selection and a
 * horizontally scrollable, keyboard-focusable region.
 */
export function DataTable<T extends RowData, S extends string = string>({
  label,
  data,
  columns,
  query,
  onQueryChange,
  getRowId,
  isLoading = false,
  isFetching = false,
  error,
  onRetry,
  empty,
  errorState,
  enableMultiSort = false,
  enableRowSelection = false,
  rowSelection: rowSelectionProp,
  onRowSelectionChange,
  rowLabel,
  enableColumnVisibility = true,
  initialColumnVisibility,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  stickyFirstColumn = false,
  onRowClick,
  toolbar,
  skeletonRows,
  className,
}: DataTableProps<T, S>) {
  const page = query.page ?? 0;
  const size = query.size ?? DEFAULT_PAGE_SIZE;
  const sort = useMemo(() => query.sort ?? [], [query.sort]);
  const selectable = enableRowSelection !== false;

  const allColumns = useMemo<DataTableColumnDef<T>[]>(
    () => (selectable ? [createSelectColumn<T>(rowLabel), ...columns] : [...columns]),
    [columns, selectable, rowLabel],
  );

  /** Column id ↔ server sort field (`meta.sortField` when they differ). */
  const sortMapping = useMemo(() => {
    const toField = new Map<string, string>();
    const toId = new Map<string, string>();
    for (const def of columns) {
      const id = columnIdOf(def);
      const field = def.meta?.sortField;
      if (id && field) {
        toField.set(id, field);
        toId.set(field, id);
      }
    }
    return { toField, toId };
  }, [columns]);

  const sorting = useMemo<SortingState>(
    () =>
      sort.map((spec) => ({
        id: sortMapping.toId.get(spec.field) ?? spec.field,
        desc: spec.direction === 'desc',
      })),
    [sort, sortMapping],
  );

  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(
    initialColumnVisibility ?? {},
  );
  const [selectionState, setSelectionState] = useState<RowSelectionState>({});
  const rowSelection = rowSelectionProp ?? selectionState;

  const rows = (data?.items ?? EMPTY_ROWS) as readonly T[];

  const table = useTable({
    features: dataTableFeatures,
    columns: allColumns,
    data: rows,
    getRowId: (row) => getRowId(row),
    state: { sorting, columnVisibility, rowSelection },
    manualSorting: true,
    enableMultiSort,
    enableRowSelection:
      typeof enableRowSelection === 'function'
        ? (row) => enableRowSelection(row.original)
        : enableRowSelection,
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      onQueryChange({
        page: 0,
        size,
        sort: next.map((s) => ({
          field: (sortMapping.toField.get(s.id) ?? s.id) as S,
          direction: s.desc ? 'desc' : 'asc',
        })),
      });
    },
    onColumnVisibilityChange: (updater) => {
      setColumnVisibility((previous) =>
        typeof updater === 'function' ? updater(previous) : updater,
      );
    },
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater;
      if (rowSelectionProp === undefined) setSelectionState(next);
      onRowSelectionChange?.(next);
    },
  });

  const visibleColumns = table.getVisibleLeafColumns();
  const columnCount = Math.max(visibleColumns.length, 1);
  const firstDataColumnId = visibleColumns.find((c) => c.id !== SELECT_COLUMN_ID)?.id;
  const hasSelectColumn = visibleColumns.some((c) => c.id === SELECT_COLUMN_ID);
  const hasError = error !== undefined && error !== null;
  const showSkeleton = isLoading && !data && !hasError;
  const refreshing = isFetching && !showSkeleton;

  function stickyClasses(columnId: string, isHeader: boolean): string | undefined {
    if (!stickyFirstColumn) return undefined;
    const isSelect = columnId === SELECT_COLUMN_ID;
    if (!isSelect && columnId !== firstDataColumnId) return undefined;
    return cn(
      'sticky z-10',
      isSelect || !hasSelectColumn ? 'left-0' : 'left-10',
      isHeader
        ? 'bg-elevated'
        : 'bg-surface group-hover:bg-elevated group-data-[state=selected]:bg-primary-soft',
    );
  }

  function handleRowClick(event: MouseEvent<HTMLTableRowElement>, row: T) {
    if (!onRowClick) return;
    const target = event.target as HTMLElement;
    if (target.closest(INTERACTIVE)) return;
    onRowClick(row);
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, row: T) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusSiblingRow(event.currentTarget, event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick?.(row);
    }
  }

  function stateRow(content: ReactNode) {
    return (
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={columnCount} className="p-0">
          {content}
        </TableCell>
      </TableRow>
    );
  }

  let body: ReactNode;
  if (hasError) {
    body = stateRow(
      typeof errorState === 'function'
        ? errorState(error)
        : (errorState ?? (
            <ErrorState error={error} size="sm" titleAs="p" {...(onRetry ? { onRetry } : {})} />
          )),
    );
  } else if (showSkeleton) {
    const count = skeletonRows ?? Math.min(size, 10);
    body = Array.from({ length: count }, (_, index) => (
      <TableRow key={`skeleton-${index}`} aria-hidden className="hover:bg-transparent">
        {visibleColumns.map((column) => (
          <TableCell key={column.id} className={stickyClasses(column.id, false)}>
            <Skeleton
              className={column.id === SELECT_COLUMN_ID ? 'size-4' : 'h-4 w-full max-w-48'}
            />
          </TableCell>
        ))}
      </TableRow>
    ));
  } else if (rows.length === 0) {
    const pastEnd = page > 0 && (data?.page.totalElements ?? 0) > 0;
    body = stateRow(
      pastEnd ? (
        <EmptyState
          size="sm"
          titleAs="p"
          icon={SearchX}
          title="This page is empty"
          description="The list got shorter since this page was opened."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onQueryChange({ page: 0, size, sort: [...sort] });
              }}
            >
              Back to the first page
            </Button>
          }
        />
      ) : (
        (empty ?? (
          <EmptyState
            size="sm"
            titleAs="p"
            icon={SearchX}
            title="No results"
            description="Try a different search or clear some filters."
          />
        ))
      ),
    );
  } else {
    body = table.getRowModel().rows.map((row) => (
      <TableRow
        key={row.id}
        data-state={row.getIsSelected() ? 'selected' : undefined}
        className={cn(
          'group',
          onRowClick &&
            'focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset',
        )}
        {...(onRowClick
          ? {
              tabIndex: 0,
              onClick: (event: MouseEvent<HTMLTableRowElement>) => {
                handleRowClick(event, row.original);
              },
              onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
                handleRowKeyDown(event, row.original);
              },
            }
          : {})}
      >
        {row.getVisibleCells().map((cell) => {
          const meta = cell.column.columnDef.meta;
          return (
            <TableCell
              key={cell.id}
              className={cn(
                meta?.align && ALIGN[meta.align],
                meta?.cellClassName,
                stickyClasses(cell.column.id, false),
              )}
            >
              <table.FlexRender cell={cell} />
            </TableCell>
          );
        })}
      </TableRow>
    ));
  }

  const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide());
  const showToolbar =
    toolbar !== undefined || (enableColumnVisibility && hideableColumns.length > 0);

  return (
    <div className={cn('space-y-3', className)}>
      {showToolbar ? (
        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <div className="ml-auto flex items-center gap-2">
            {refreshing ? <Spinner size="sm" label="Updating results" /> : null}
            {enableColumnVisibility && hideableColumns.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Settings2 aria-hidden />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-44">
                  <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {hideableColumns.map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(checked) => {
                        column.toggleVisibility(checked);
                      }}
                      onSelect={(event) => {
                        event.preventDefault();
                      }}
                    >
                      {columnLabel(column as Column<DataTableFeatures, RowData>)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        role="region"
        aria-label={label}
        // Focusable so keyboard users can scroll it sideways on small screens.
        tabIndex={0}
        className="border-border bg-surface focus-visible:ring-ring relative w-full overflow-x-auto rounded-lg border outline-none focus-visible:ring-2"
      >
        <table
          data-slot="table"
          aria-busy={showSkeleton || refreshing || undefined}
          className="w-full caption-bottom text-base"
        >
          <caption className="sr-only">{label}</caption>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const { column } = header;
                  const meta = column.columnDef.meta;
                  const canSort = column.getCanSort();
                  const sorted = column.getIsSorted();
                  let ariaSort: 'ascending' | 'descending' | 'none' | undefined;
                  if (canSort) {
                    ariaSort =
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none';
                  }
                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      aria-sort={ariaSort}
                      className={cn(
                        meta?.align && ALIGN[meta.align],
                        meta?.headerClassName,
                        stickyClasses(column.id, true),
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={column.getToggleSortingHandler()}
                          className={cn(
                            'hover:bg-surface focus-visible:ring-ring -mx-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 font-semibold outline-none focus-visible:ring-2',
                            meta?.align === 'right' && 'flex-row-reverse',
                          )}
                        >
                          <table.FlexRender header={header} />
                          <SortIcon sorted={sorted} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className={cn('transition-opacity', refreshing && 'opacity-60')}>
            {body}
          </TableBody>
        </table>
      </div>
      {showSkeleton ? (
        <span role="status" className="sr-only">
          Loading {label}
        </span>
      ) : null}

      {data && !hasError ? (
        <DataTablePagination
          page={page}
          size={size}
          totalElements={data.page.totalElements}
          totalPages={data.page.totalPages}
          pageSizeOptions={pageSizeOptions}
          onPageChange={(next) => {
            onQueryChange({ page: next, size, sort: [...sort] });
          }}
          onSizeChange={(next) => {
            onQueryChange({ page: 0, size: next, sort: [...sort] });
          }}
        />
      ) : null}
    </div>
  );
}
