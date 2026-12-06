import {
  columnVisibilityFeature,
  metaHelper,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  type CellContext,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';

/** Per-column presentation options (`meta` on a column def). */
export interface DataTableColumnMeta {
  /** Name in the column-visibility menu when the header is not a plain string. */
  label?: string;
  /** Server sort field when it differs from the column id. */
  sortField?: string;
  /** Cell and header alignment. Numbers usually `right`. */
  align?: 'left' | 'center' | 'right';
  headerClassName?: string;
  cellClassName?: string;
}

/**
 * The TanStack Table v9 features every DataTable registers. Server-side sorting and
 * pagination: no client row models are registered (the service sorts and pages).
 */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type DataTableFeatures = typeof dataTableFeatures;

/** A column for `DataTable<T>`. The column id doubles as the server sort field. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns of mixed value types share one array
export type DataTableColumnDef<T extends RowData, V = any> = ColumnDef<DataTableFeatures, T, V>;

export type DataTableCellContext<T extends RowData, V = unknown> = CellContext<
  DataTableFeatures,
  T,
  V
>;
