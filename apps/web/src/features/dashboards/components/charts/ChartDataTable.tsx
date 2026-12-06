import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@hrms/ui-web';
import type { ReactNode } from 'react';

export interface ChartDataTableProps {
  /** Names the table (and the disclosure). */
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}

/**
 * The table view of a chart: the same numbers as text, behind a disclosure, so nothing is
 * conveyed by color or shape alone (doc 08 §4, WCAG 1.1.1 / 1.4.1).
 */
export function ChartDataTable({ caption, columns, rows }: ChartDataTableProps) {
  return (
    <details className="group">
      <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring cursor-pointer rounded-sm text-sm outline-none focus-visible:ring-2">
        Show data table
      </summary>
      <div className="mt-3 max-h-64 overflow-auto">
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow>
              {columns.map((column, i) => (
                <TableHead key={column} className={i > 0 ? 'text-right' : undefined}>
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, r) => (
              <TableRow key={r}>
                {row.map((cell, i) => (
                  <TableCell key={i} className={i > 0 ? 'text-right tabular-nums' : undefined}>
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </details>
  );
}
