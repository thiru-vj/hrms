'use client';

import { formatDate, formatDateTime, isIsoDate, type DateStyle } from '@hrms/shared-utils';
import {
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  StatusBadge,
  type BadgeTone,
} from '@hrms/ui-web';
import { createColumnHelper, type RowData } from '@tanstack/react-table';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';
import { Fragment } from 'react';
import type { DataTableColumnDef, DataTableColumnMeta, DataTableFeatures } from './types';

/** Shown for null / undefined / empty values. */
export const EMPTY_CELL = '—';

/** TanStack column helper bound to the DataTable features, for fully custom columns. */
export function createDataTableColumnHelper<T extends RowData>() {
  return createColumnHelper<DataTableFeatures, T>();
}

/** Options shared by the column helpers. `id` is also the server sort field. */
export interface ColumnOptions {
  id: string;
  header: string;
  /** Default true (accessor columns). Set false for fields the service can't sort by. */
  enableSorting?: boolean;
  /** Default true. Set false for columns that must stay visible (e.g. the name). */
  enableHiding?: boolean;
  meta?: DataTableColumnMeta;
}

function baseColumn(options: ColumnOptions) {
  return {
    id: options.id,
    header: options.header,
    ...(options.enableSorting === undefined ? {} : { enableSorting: options.enableSorting }),
    ...(options.enableHiding === undefined ? {} : { enableHiding: options.enableHiding }),
    ...(options.meta ? { meta: options.meta } : {}),
  };
}

export interface TextColumnOptions<T> extends ColumnOptions {
  accessor: (row: T) => string | number | null | undefined;
  /** Default {@link EMPTY_CELL}. */
  fallback?: string;
}

/** Plain text / number column. */
export function textColumn<T extends RowData>(
  options: TextColumnOptions<T>,
): DataTableColumnDef<T, string | number | null | undefined> {
  const fallback = options.fallback ?? EMPTY_CELL;
  return {
    ...baseColumn(options),
    accessorFn: (row) => options.accessor(row),
    cell: ({ getValue }) => {
      const value = getValue();
      return value === null || value === undefined || value === '' ? fallback : String(value);
    },
  };
}

export interface DateColumnOptions<T> extends ColumnOptions {
  /** A calendar date (`YYYY-MM-DD`) or an ISO instant / Date. */
  accessor: (row: T) => string | Date | null | undefined;
  /** Default `medium`. */
  style?: DateStyle;
  /** Instants only: show the time too. */
  withTime?: boolean;
  /** Zone for instants. Default: the browser's zone. Calendar dates ignore it. */
  timeZone?: string;
  locale?: string;
  fallback?: string;
}

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Date column formatted with `@hrms/shared-utils` (never `toLocaleString`, doc 08 §4). */
export function dateColumn<T extends RowData>(
  options: DateColumnOptions<T>,
): DataTableColumnDef<T, string | Date | null | undefined> {
  const { style = 'medium', withTime = false, locale, fallback = EMPTY_CELL } = options;
  return {
    ...baseColumn(options),
    accessorFn: (row) => options.accessor(row),
    cell: ({ getValue }) => {
      const value = getValue();
      if (value === null || value === undefined || value === '') return fallback;
      const localeOption = locale ? { locale } : {};
      if (typeof value === 'string' && isIsoDate(value)) {
        return formatDate(value, { style, ...localeOption });
      }
      const timeZone = options.timeZone ?? browserTimeZone();
      return withTime
        ? formatDateTime(value, { timeZone, style, ...localeOption })
        : formatDate(value, { timeZone, style, ...localeOption });
    },
  };
}

type Mapper<V extends string, R> = Partial<Record<V, R>> | ((value: V) => R | undefined);

function mapValue<V extends string, R>(mapper: Mapper<V, R> | undefined, value: V): R | undefined {
  if (!mapper) return undefined;
  return typeof mapper === 'function' ? mapper(value) : mapper[value];
}

export interface BadgeColumnOptions<T, V extends string> extends ColumnOptions {
  accessor: (row: T) => V | null | undefined;
  /** Value → badge tone (object or function). Unmapped values are `neutral`. */
  tone: Mapper<V, BadgeTone>;
  /** Value → visible text. Default: the value itself. */
  label?: Mapper<V, string>;
  /** Value → icon, so color is never the only signal (doc 08 §4). */
  icon?: Mapper<V, LucideIcon>;
  fallback?: string;
}

/** Status column rendered as a StatusBadge (tone + label + optional icon). */
export function badgeColumn<T extends RowData, V extends string>(
  options: BadgeColumnOptions<T, V>,
): DataTableColumnDef<T, V | null | undefined> {
  const fallback = options.fallback ?? EMPTY_CELL;
  return {
    ...baseColumn(options),
    accessorFn: (row) => options.accessor(row),
    cell: ({ getValue }) => {
      const value = getValue();
      if (value == null) return fallback;
      return (
        <StatusBadge
          tone={mapValue(options.tone, value) ?? 'neutral'}
          label={mapValue(options.label, value) ?? value}
          icon={mapValue(options.icon, value)}
        />
      );
    },
  };
}

export interface RowAction<T> {
  label: string;
  icon?: LucideIcon;
  onSelect: (row: T) => void;
  /** `destructive` for deactivate / delete / reject. */
  variant?: 'default' | 'destructive';
  disabled?: boolean;
  /** Draw a separator above this item. */
  separatorBefore?: boolean;
}

export interface ActionsColumnOptions<T> {
  /** Names the row for the menu button, e.g. `(e) => e.fullName` → "Actions for Ada Lovelace". */
  rowLabel?: (row: T) => string;
  /** Visually hidden header text. Default "Actions". */
  header?: string;
}

/**
 * Trailing "⋯" menu column. `actions` may depend on the row (permissions, status);
 * `false` / `null` entries are skipped, and a row with no actions shows no button.
 */
export function createActionsColumn<T extends RowData>(
  actions:
    readonly RowAction<T>[] | ((row: T) => readonly (RowAction<T> | false | null | undefined)[]),
  options: ActionsColumnOptions<T> = {},
): DataTableColumnDef<T, unknown> {
  const headerText = options.header ?? 'Actions';
  return {
    id: 'actions',
    header: () => <span className="sr-only">{headerText}</span>,
    enableSorting: false,
    enableHiding: false,
    meta: { label: headerText, align: 'right', cellClassName: 'w-12', headerClassName: 'w-12' },
    cell: ({ row }) => {
      const list = (typeof actions === 'function' ? actions(row.original) : actions).filter(
        (action): action is RowAction<T> => Boolean(action),
      );
      if (list.length === 0) return null;
      const name = options.rowLabel?.(row.original);
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton size="sm" aria-label={name ? `Actions for ${name}` : 'Row actions'}>
              <MoreHorizontal aria-hidden />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-40">
            {list.map((action, index) => {
              const Icon = action.icon;
              return (
                <Fragment key={action.label}>
                  {action.separatorBefore && index > 0 ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem
                    variant={action.variant ?? 'default'}
                    disabled={action.disabled ?? false}
                    onSelect={() => {
                      action.onSelect(row.original);
                    }}
                  >
                    {Icon ? <Icon aria-hidden /> : null}
                    {action.label}
                  </DropdownMenuItem>
                </Fragment>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  };
}

/** Column id of the built-in selection column. */
export const SELECT_COLUMN_ID = 'select';

/** Checkbox column added by DataTable when row selection is on. */
export function createSelectColumn<T extends RowData>(
  rowLabel?: (row: T) => string,
): DataTableColumnDef<T, unknown> {
  return {
    id: SELECT_COLUMN_ID,
    enableSorting: false,
    enableHiding: false,
    meta: { label: 'Select', headerClassName: 'w-10', cellClassName: 'w-10' },
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={
          table.getIsAllPageRowsSelected()
            ? true
            : table.getIsSomePageRowsSelected()
              ? 'indeterminate'
              : false
        }
        onCheckedChange={(checked) => {
          table.toggleAllPageRowsSelected(checked === true);
        }}
      />
    ),
    cell: ({ row }) => {
      const name = rowLabel?.(row.original);
      return (
        <Checkbox
          aria-label={name ? `Select ${name}` : 'Select row'}
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onCheckedChange={(checked) => {
            row.toggleSelected(checked === true);
          }}
        />
      );
    },
  };
}
