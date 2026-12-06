import type { AppError, CsvExport, ReportFilters } from '@hrms/data-access';
import type { ReportType } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { auditKeys } from '../audit/keys';

export interface ExportReportVariables<T extends ReportType = ReportType> {
  type: T;
  filters: ReportFilters<T>;
}

/**
 * Build the CSV of **every** row matching the filters (`reports.exportCsv`). A mutation,
 * not a query: each export is an audited action (`REPORT_EXPORTED`) and must not be cached.
 * The caller turns the returned `CsvExport` into a download.
 */
export function useExportReport(): UseMutationResult<CsvExport, AppError, ExportReportVariables> {
  return useAppMutation({
    mutationFn: (services, { type, filters }: ExportReportVariables) =>
      services.reports.exportCsv(type, filters),
    invalidate: ({ mode }) => [auditKeys.all(mode)],
  });
}
