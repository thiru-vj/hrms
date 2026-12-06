/** CSV export helpers (RFC 4180). Platform-neutral: returns a string, never a Blob. */

export type CsvValue = string | number | boolean | null | undefined;

export interface CsvColumn<T> {
  header: string;
  /** A property key of the row, or an accessor. */
  value: (keyof T & string) | ((row: T) => CsvValue);
}

export interface CsvOptions {
  /** RFC 4180 uses CRLF. */
  lineEnding?: '\r\n' | '\n';
  /** Prefix with a UTF-8 BOM so Excel detects the encoding. */
  bom?: boolean;
  /**
   * Neutralize spreadsheet formulas (CSV injection): string cells starting with
   * `=`, `+`, `-`, `@`, TAB or CR get a leading `'`. Numbers are never touched.
   */
  escapeFormulas?: boolean;
}

const BOM = String.fromCharCode(0xfeff);
const NEEDS_QUOTES = /[",\r\n]|^\s|\s$/;
const FORMULA_START = /^[=+\-@\t\r]/;

function cellText(value: CsvValue, escapeFormulas: boolean): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return escapeFormulas && FORMULA_START.test(value) ? `'${value}` : value;
}

/** Quote a single field when it contains a comma, quote, line break or edge whitespace. */
export function escapeCsvField(text: string): string {
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Build a CSV document: one header record, then one record per row. No trailing line break. */
export function toCsv<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
  options: CsvOptions = {},
): string {
  const { lineEnding = '\r\n', bom = false, escapeFormulas = false } = options;
  const header = columns.map((c) => escapeCsvField(c.header)).join(',');
  const records = rows.map((row) =>
    columns
      .map((column) => {
        const raw =
          typeof column.value === 'function'
            ? column.value(row)
            : (row[column.value] as unknown as CsvValue);
        return escapeCsvField(cellText(raw, escapeFormulas));
      })
      .join(','),
  );
  return (bom ? BOM : '') + [header, ...records].join(lineEnding);
}
