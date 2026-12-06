'use client';

import {
  useCan,
  useExportReport,
  usePermission,
  useReport,
  useReportSummary,
} from '@hrms/app-core';
import type { ListQuery } from '@hrms/data-access';
import type { ReportRow, ReportType } from '@hrms/domain';
import { instantToZonedDate } from '@hrms/shared-utils';
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  toast,
} from '@hrms/ui-web';
import { ArrowLeft, Download, FileSearch } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { useViewerTimeZone } from '@/features/notifications';
import { routes } from '@/lib/routes';
import { DataTable, EmptyState, FilterBar, PageHeader } from '@/shared/components';
import { useAppErrorToast, useListQueryState, type FilterDefs } from '@/shared/hooks';
import { downloadCsv } from '../lib/download';
import { availableReports, reportDefinition } from '../lib/labels';
import type { ReportSpec } from './report-specs';
import { ReportSummaryChart } from './ReportSummaryChart';

/** Switch between the reports the user may open. */
function ReportPicker({ current }: { current: ReportType }) {
  const can = useCan();
  const router = useRouter();
  const reports = availableReports(can);
  return (
    <Select
      value={current}
      onValueChange={(type) => {
        router.push(routes.reports.detail(type));
      }}
    >
      <SelectTrigger aria-label="Report" className="w-full sm:w-56">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {reports.map((r) => (
          <SelectItem key={r.type} value={r.type}>
            {r.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * One report: picker, filters (all in the URL), summary chart over every matching row, a
 * paged / sorted preview table and the CSV export of the full filtered result.
 */
export function ReportView<T extends ReportType, F extends FilterDefs>({
  spec,
}: {
  spec: ReportSpec<T, F>;
}) {
  const definition = reportDefinition(spec.type);
  const orgWide = usePermission('report:read:any');
  const state = useListQueryState(spec.config);
  const timeZone = useViewerTimeZone();
  const today = useMemo(() => instantToZonedDate(new Date(), timeZone), [timeZone]);
  const filters = useMemo(() => spec.toFilters(state.filters, today), [spec, state.filters, today]);
  const report = useReport(
    spec.type,
    filters,
    // Unknown sort fields from the URL are ignored by the service.
    state.query as unknown as ListQuery<keyof ReportRow<T> & string>,
  );
  const summary = useReportSummary(spec.type, filters);
  const columns = useMemo(() => spec.columns(timeZone), [spec, timeZone]);
  const exportReport = useExportReport();
  const showError = useAppErrorToast();

  const onExport = () => {
    exportReport.mutate(
      { type: spec.type, filters },
      {
        onSuccess: (csv) => {
          downloadCsv(csv);
          toast.success('Report exported', { description: csv.filename });
        },
        onError: (error) => {
          showError(error, { title: 'Could not export the report' });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={definition.title}
        description={`${definition.description} ${
          orgWide ? 'Covers the whole organization.' : 'Covers your direct reports.'
        }`}
        actions={
          <>
            <Button variant="ghost" asChild>
              <Link href={routes.reports.list}>
                <ArrowLeft aria-hidden />
                All reports
              </Link>
            </Button>
            <Button
              onClick={onExport}
              disabled={exportReport.isPending}
              aria-busy={exportReport.isPending || undefined}
            >
              {exportReport.isPending ? (
                <Spinner size="sm" label="Preparing CSV" />
              ) : (
                <Download aria-hidden />
              )}
              {exportReport.isPending ? 'Preparing CSV…' : 'Export CSV'}
            </Button>
          </>
        }
      />

      <FilterBar
        {...(spec.searchPlaceholder
          ? {
              search: {
                value: state.filters.q,
                onChange: (q: string) => {
                  state.setFilters({ q } as Parameters<typeof state.setFilters>[0]);
                },
                placeholder: spec.searchPlaceholder,
              },
            }
          : {})}
        activeCount={state.activeFilterCount}
        onClear={state.reset}
      >
        <ReportPicker current={spec.type} />
        {spec.renderFilters({ filters, state, today })}
      </FilterBar>

      <ReportSummaryChart
        summary={summary.data}
        isLoading={summary.isPending}
        error={summary.error}
        onRetry={() => {
          void summary.refetch();
        }}
      />

      <DataTable<ReportRow<T>>
        label={`${definition.title} report`}
        data={report.data}
        columns={columns}
        query={state.query}
        onQueryChange={state.setQuery}
        getRowId={spec.rowId}
        isLoading={report.isPending}
        isFetching={report.isFetching}
        error={report.error}
        onRetry={() => {
          void report.refetch();
        }}
        empty={
          <EmptyState
            icon={FileSearch}
            size="sm"
            titleAs="p"
            title="No rows match these filters"
            description="Try a wider date range or clear a filter."
          />
        }
      />
    </div>
  );
}
