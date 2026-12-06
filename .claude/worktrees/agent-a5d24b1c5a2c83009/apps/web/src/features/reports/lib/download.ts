import type { CsvExport } from '@hrms/data-access';

/**
 * Save a `CsvExport` as a file: a Blob behind an object URL, clicked through a temporary
 * `<a download>`. The URL is revoked right after the click (the download keeps its copy).
 */
export function downloadCsv(csv: CsvExport): void {
  const blob = new Blob([csv.content], { type: `${csv.mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = csv.filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}
