import type { AppError, ListQuery, Page, ReportFilters, ReportSummary } from '@hrms/data-access';
import type { ReportRow, ReportType } from '@hrms/domain';
import { keepPreviousData } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { reportKeys } from './keys';

/** Report figures move with attendance and leave; a minute of staleness is fine. */
const REPORT_STALE_MS = 60_000;

/**
 * One page of a report (`report:read:team` → the caller's direct reports,
 * `report:read:any` → the organization). Pass `filters: null` to wait (e.g. invalid input).
 */
export function useReport<T extends ReportType>(
  type: T,
  filters: ReportFilters<T> | null,
  query: ListQuery<keyof ReportRow<T> & string> = {},
): UseQueryResult<Page<ReportRow<T>>, AppError> {
  return useAppQuery({
    queryKey: (mode) => reportKeys.run(mode, type, filters, query),
    // Disabled while `filters` is null.
    queryFn: (services) => services.reports.run(type, filters ?? ({} as ReportFilters<T>), query),
    enabled: filters !== null,
    placeholderData: keepPreviousData,
    staleTime: REPORT_STALE_MS,
  });
}

/** Chart totals over the whole filtered report (not just the visible page). */
export function useReportSummary<T extends ReportType>(
  type: T,
  filters: ReportFilters<T> | null,
): UseQueryResult<ReportSummary, AppError> {
  return useAppQuery({
    queryKey: (mode) => reportKeys.summary(mode, type, filters),
    queryFn: (services) => services.reports.summary(type, filters ?? ({} as ReportFilters<T>)),
    enabled: filters !== null,
    placeholderData: keepPreviousData,
    staleTime: REPORT_STALE_MS,
  });
}
