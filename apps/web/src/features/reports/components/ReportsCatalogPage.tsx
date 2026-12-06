'use client';

import { useCan, usePermission } from '@hrms/app-core';
import { Card, CardDescription, CardHeader, CardTitle } from '@hrms/ui-web';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { PageHeader } from '@/shared/components';
import { REPORT_ICON, availableReports } from '../lib/labels';

/** `/reports`: the report catalogue, filtered by the user's permissions. */
export function ReportsCatalogPage() {
  const can = useCan();
  const orgWide = usePermission('report:read:any');
  const reports = availableReports(can);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={
          orgWide
            ? 'Pick a report, filter it, preview the rows and export them as CSV. Reports cover the whole organization.'
            : 'Pick a report, filter it, preview the rows and export them as CSV. Reports cover your direct reports.'
        }
      />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Available reports">
        {reports.map((report) => {
          const Icon = REPORT_ICON[report.type];
          return (
            <li key={report.type}>
              <Link
                href={routes.reports.detail(report.type)}
                className="focus-visible:ring-ring group block h-full rounded-xl focus-visible:ring-2 focus-visible:outline-none"
              >
                <Card className="group-hover:border-primary h-full transition-colors">
                  <CardHeader>
                    <div className="flex items-start gap-3">
                      <span className="bg-primary-soft text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                        <Icon aria-hidden className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <CardTitle>
                          <h2 className="flex items-center gap-1">
                            {report.title}
                            <ChevronRight
                              aria-hidden
                              className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5"
                            />
                          </h2>
                        </CardTitle>
                        <CardDescription>{report.description}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
