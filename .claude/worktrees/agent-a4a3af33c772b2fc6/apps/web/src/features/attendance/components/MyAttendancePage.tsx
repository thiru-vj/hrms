'use client';

import { useMyAttendanceHistory, useMyMonthSummary, useTodayAttendance } from '@hrms/app-core';
import type { IsoDate } from '@hrms/domain';
import { addMonths, isIsoMonth, monthOf, monthRange } from '@hrms/shared-utils';
import { Button, Card, CardContent, CardHeader, CardTitle, IconButton } from '@hrms/ui-web';
import { ChevronLeft, ChevronRight, ClipboardPen } from 'lucide-react';
import { useState } from 'react';
import { ErrorState, LoadingState, PageHeader } from '@/shared/components';
import { textFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import { AttendanceCalendar } from './AttendanceCalendar';
import { AttendanceHistoryTable } from './AttendanceHistoryTable';
import { CheckInCard } from './CheckInCard';
import { CorrectionRequestDrawer } from './CorrectionRequestDrawer';
import { MonthSummaryStats } from './MonthSummaryStats';

const MONTH_STATE = { filters: { month: textFilter() } } satisfies ListQueryConfig;

function monthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function MonthView({
  month,
  today,
  timeZone,
}: {
  month: string;
  today: IsoDate;
  timeZone: string;
}) {
  const { setFilter } = useListQueryState(MONTH_STATE);
  const range = monthRange(month);
  const history = useMyAttendanceHistory(range);
  const summary = useMyMonthSummary(month);
  const [correctionDate, setCorrectionDate] = useState<IsoDate | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = monthOf(today);
  const label = `Attendance for ${monthTitle(month)}`;

  const openCorrection = (date: IsoDate | null) => {
    setCorrectionDate(date);
    setDrawerOpen(true);
  };
  const goTo = (next: string) => {
    setFilter('month', next === current ? undefined : next);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <IconButton
            aria-label="Previous month"
            variant="ghost"
            onClick={() => {
              goTo(addMonths(month, -1));
            }}
          >
            <ChevronLeft aria-hidden />
          </IconButton>
          <h2
            className="text-foreground min-w-40 text-center text-lg font-semibold"
            aria-live="polite"
          >
            {monthTitle(month)}
          </h2>
          <IconButton
            aria-label="Next month"
            variant="ghost"
            disabled={month >= current}
            onClick={() => {
              goTo(addMonths(month, 1));
            }}
          >
            <ChevronRight aria-hidden />
          </IconButton>
        </div>
        {month !== current ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              goTo(current);
            }}
          >
            This month
          </Button>
        ) : null}
      </div>

      {summary.error && !summary.data ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <MonthSummaryStats summary={summary.data} isLoading={summary.isPending} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Calendar</CardTitle>
        </CardHeader>
        <CardContent>
          {history.data ? (
            <AttendanceCalendar
              days={history.data}
              today={today}
              label={label}
              onRequestCorrection={openCorrection}
            />
          ) : history.error ? (
            <ErrorState error={history.error} onRetry={() => void history.refetch()} />
          ) : (
            <LoadingState label="Loading the calendar" lines={6} />
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="history-title" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="history-title" className="text-foreground text-lg font-semibold">
            History
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              openCorrection(null);
            }}
          >
            <ClipboardPen aria-hidden />
            Request correction
          </Button>
        </div>
        {history.data ? (
          <AttendanceHistoryTable
            days={history.data}
            today={today}
            timeZone={timeZone}
            label={`History for ${monthTitle(month)}`}
            onRequestCorrection={openCorrection}
          />
        ) : history.error ? null : (
          <LoadingState label="Loading the history" lines={5} />
        )}
      </section>

      <CorrectionRequestDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        today={today}
        initialDate={correctionDate}
      />
    </>
  );
}

/** `/attendance`: today's card, the month (stats + calendar) and the history table (B18). */
export function MyAttendancePage() {
  const today = useTodayAttendance();
  const { filters } = useListQueryState(MONTH_STATE);
  const todayDate = today.data?.date;
  const current = todayDate ? monthOf(todayDate) : null;
  const requested = filters.month && isIsoMonth(filters.month) ? filters.month : null;
  const month = requested && current && requested <= current ? requested : current;

  return (
    <div className="space-y-6">
      <PageHeader title="My attendance" description="Check in and out, and review your month." />
      <CheckInCard />
      {today.data && month ? (
        <MonthView month={month} today={today.data.date} timeZone={today.data.zoneId} />
      ) : today.error ? null : (
        <LoadingState label="Loading your month" lines={4} />
      )}
    </div>
  );
}
