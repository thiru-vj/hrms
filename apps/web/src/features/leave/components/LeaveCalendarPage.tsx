'use client';

import type { Route } from 'next';
import { useCan, useCompanySettings, useLeaveCalendar } from '@hrms/app-core';
import type {
  Holiday,
  LeaveCalendarEntry,
  LeaveCalendarScope,
  LeaveCalendarView,
  Weekday,
} from '@hrms/domain';
import {
  addDays,
  addMonths,
  eachDay,
  formatDate,
  isIsoMonth,
  isoWeekday,
  monthOf,
  monthRange,
} from '@hrms/shared-utils';
import {
  Badge,
  Button,
  IconButton,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  cn,
} from '@hrms/ui-web';
import { CalendarDays, ChevronLeft, ChevronRight, List, PartyPopper } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/shared/components';
import { useViewerClock } from '../hooks/useViewerClock';
import { formatLeaveDays, formatLeaveRange } from '../leave-format';
import { LeaveStatusBadge } from './LeaveStatusBadge';

type CalendarViewMode = 'month' | 'list';

const SCOPE_LABEL: Record<LeaveCalendarScope, string> = {
  self: 'Just me',
  team: 'My team',
  org: 'Whole organization',
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DEFAULT_WEEK_START: Weekday = 1;
const DEFAULT_WEEKEND: readonly Weekday[] = [6, 7];

/** Column headers starting on `weekStartsOn` (ISO weekday, 1 = Monday). */
export function weekdayHeaders(weekStartsOn: Weekday = DEFAULT_WEEK_START): string[] {
  return Array.from({ length: 7 }, (_, i) => WEEKDAYS[(weekStartsOn - 1 + i) % 7] ?? '');
}

/**
 * Whole weeks around a month: from the `weekStartsOn` day on or before the 1st to the
 * day before it on or after the last day (Monday → Sunday by default; company setting).
 */
export function monthGrid(
  month: string,
  weekStartsOn: Weekday = DEFAULT_WEEK_START,
): { from: string; to: string; days: string[] } {
  const range = monthRange(month);
  const offset = (date: string) => (isoWeekday(date) - weekStartsOn + 7) % 7;
  const from = addDays(range.from, -offset(range.from));
  const to = addDays(range.to, 6 - offset(range.to));
  return { from, to, days: eachDay(from, to) };
}

function coversDate(entry: LeaveCalendarEntry, date: string): boolean {
  return entry.startDate <= date && date <= entry.endDate;
}

function EntryChip({ entry, date }: { entry: LeaveCalendarEntry; date: string }) {
  const pending = entry.status === 'PENDING';
  const half =
    (date === entry.startDate && entry.startSession === 'SECOND_HALF') ||
    (date === entry.endDate && entry.endSession === 'FIRST_HALF');
  return (
    <li
      className={cn(
        'truncate rounded px-1.5 py-0.5 text-xs',
        pending
          ? 'border-tertiary-strong text-tertiary-strong border border-dashed'
          : 'bg-primary-soft text-primary',
      )}
      title={`${entry.employee.fullName} · ${entry.leaveType.name}${pending ? ' (pending)' : ''}`}
    >
      {entry.employee.fullName}
      {half ? ' ½' : ''}
      <span className="sr-only">
        , {entry.leaveType.name}
        {pending ? ', pending' : ''}
      </span>
    </li>
  );
}

function MonthGrid({
  month,
  view,
  today,
  weekStartsOn,
  weekendDays,
}: {
  month: string;
  view: LeaveCalendarView;
  today: string;
  weekStartsOn: Weekday;
  weekendDays: readonly Weekday[];
}) {
  const { days } = monthGrid(month, weekStartsOn);
  const holidayByDate = new Map(view.holidays.map((h) => [h.date, h]));
  return (
    <div className="border-border overflow-x-auto rounded-lg border">
      <table
        className="w-full min-w-[42rem] table-fixed border-collapse"
        aria-label="Leave calendar month"
      >
        <thead>
          <tr>
            {weekdayHeaders(weekStartsOn).map((d) => (
              <th
                key={d}
                scope="col"
                className="text-muted-foreground border-border border-b px-2 py-1.5 text-left text-xs font-medium"
              >
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: days.length / 7 }, (_, w) => (
            <tr key={w}>
              {days.slice(w * 7, w * 7 + 7).map((date) => {
                const inMonth = monthOf(date) === month;
                const holiday = holidayByDate.get(date);
                const entries = view.entries.filter((e) => coversDate(e, date));
                const weekend = weekendDays.includes(isoWeekday(date));
                return (
                  <td
                    key={date}
                    className={cn(
                      'border-border h-28 border-t border-r align-top last:border-r-0',
                      (weekend || holiday) && 'bg-surface',
                      !inMonth && 'opacity-50',
                    )}
                  >
                    <div className="flex h-full flex-col gap-1 p-1.5">
                      <span
                        className={cn(
                          'text-xs tabular-nums',
                          date === today
                            ? 'bg-primary text-primary-foreground inline-flex size-5 items-center justify-center rounded-full font-semibold'
                            : 'text-muted-foreground',
                        )}
                        aria-label={formatDate(date, { style: 'full' })}
                      >
                        {Number(date.slice(8))}
                      </span>
                      {holiday ? (
                        <Badge tone="success" className="max-w-full truncate">
                          <PartyPopper aria-hidden />
                          {holiday.name}
                        </Badge>
                      ) : null}
                      {entries.length > 0 ? (
                        <ul
                          className="space-y-0.5"
                          aria-label={`${String(entries.length)} on leave`}
                        >
                          {entries.slice(0, 3).map((e) => (
                            <EntryChip key={e.requestId} entry={e} date={date} />
                          ))}
                          {entries.length > 3 ? (
                            <li className="text-muted-foreground text-xs">
                              +{entries.length - 3} more
                            </li>
                          ) : null}
                        </ul>
                      ) : null}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListView({ view, month }: { view: LeaveCalendarView; month: string }) {
  const { from, to } = monthRange(month);
  const entries = view.entries.filter((e) => e.endDate >= from && e.startDate <= to);
  const holidays = view.holidays.filter((h) => h.date >= from && h.date <= to);
  return (
    <div className="space-y-6">
      {entries.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Nobody is away this month"
          description="Approved and pending leave in the selected scope appears here."
          bordered
        />
      ) : (
        <ul
          className="divide-border border-border divide-y rounded-lg border"
          aria-label="Leave this month"
        >
          {entries.map((e) => (
            <li key={e.requestId} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-foreground text-sm font-medium">{e.employee.fullName}</p>
                <p className="text-muted-foreground text-xs">
                  {e.leaveType.name} · {formatLeaveRange(e)} · {formatLeaveDays(e.totalDays)}
                </p>
              </div>
              <LeaveStatusBadge status={e.status} />
            </li>
          ))}
        </ul>
      )}
      <HolidayList holidays={holidays} />
    </div>
  );
}

function HolidayList({ holidays }: { holidays: readonly Holiday[] }) {
  if (holidays.length === 0) return null;
  return (
    <section aria-labelledby="calendar-holidays" className="space-y-2">
      <h2 id="calendar-holidays" className="text-foreground text-sm font-semibold">
        Holidays
      </h2>
      <ul className="space-y-1">
        {holidays.map((h) => (
          <li key={h.id} className="text-foreground flex items-center gap-2 text-sm">
            <PartyPopper aria-hidden className="text-muted-foreground size-4" />
            {formatDate(h.date, { style: 'medium' })} · {h.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `/leave/calendar`: month grid or list, holidays overlaid, scope limited by permission (B22). */
export function LeaveCalendarPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { today } = useViewerClock();
  const can = useCan();

  const scopes = useMemo<LeaveCalendarScope[]>(
    () => [
      'self',
      ...(can('leave:read:team') ? (['team'] as const) : []),
      ...(can('leave:read:any') ? (['org'] as const) : []),
    ],
    [can],
  );
  const rawMonth = params.get('month') ?? '';
  const month = isIsoMonth(rawMonth) ? rawMonth : monthOf(today);
  const view: CalendarViewMode = params.get('view') === 'list' ? 'list' : 'month';
  const rawScope = params.get('scope') as LeaveCalendarScope | null;
  const defaultScope = scopes.includes('team') ? 'team' : 'self';
  const scope = rawScope && scopes.includes(rawScope) ? rawScope : defaultScope;
  const includePending = params.get('pending') !== 'false';

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
    },
    [params, pathname, router],
  );

  // Weeks start on the company's `weekStartsOn`; weekends are shaded per the settings.
  const company = useCompanySettings();
  const weekStartsOn = company.data?.weekStartsOn ?? DEFAULT_WEEK_START;
  const weekendDays = company.data?.weekendDays ?? DEFAULT_WEEKEND;
  const grid = monthGrid(month, weekStartsOn);
  const calendar = useLeaveCalendar({ from: grid.from, to: grid.to, scope, includePending });
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave calendar"
        description="Who is away, for you, your team or the organization."
      />
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <IconButton
            aria-label="Previous month"
            onClick={() => {
              update({ month: addMonths(month, -1) });
            }}
          >
            <ChevronLeft aria-hidden />
          </IconButton>
          <h2
            className="text-foreground w-40 text-center text-base font-semibold"
            aria-live="polite"
          >
            {monthLabel}
          </h2>
          <IconButton
            aria-label="Next month"
            onClick={() => {
              update({ month: addMonths(month, 1) });
            }}
          >
            <ChevronRight aria-hidden />
          </IconButton>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              update({ month: null });
            }}
          >
            Today
          </Button>
        </div>
        {scopes.length > 1 ? (
          <Select
            value={scope}
            onValueChange={(v) => {
              update({ scope: v });
            }}
          >
            <SelectTrigger aria-label="Scope" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {scopes.map((s) => (
                <SelectItem key={s} value={s}>
                  {SCOPE_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <div className="flex items-center gap-2">
          <Switch
            id="calendar-pending"
            checked={includePending}
            onCheckedChange={(checked) => {
              update({ pending: checked ? null : 'false' });
            }}
          />
          <Label htmlFor="calendar-pending">Show pending</Label>
        </div>
        <Tabs
          value={view}
          onValueChange={(v) => {
            update({ view: v === 'list' ? 'list' : null });
          }}
          className="ml-auto"
        >
          <TabsList aria-label="View">
            <TabsTrigger value="month">
              <CalendarDays aria-hidden />
              Month
            </TabsTrigger>
            <TabsTrigger value="list">
              <List aria-hidden />
              List
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {calendar.data === undefined ? (
        calendar.error ? (
          <ErrorState error={calendar.error} onRetry={() => void calendar.refetch()} />
        ) : (
          <LoadingState label="Loading calendar" lines={6} />
        )
      ) : (
        <div className={cn(calendar.isFetching && 'opacity-70 transition-opacity')}>
          {view === 'month' ? (
            <div className="space-y-4">
              <MonthGrid
                month={month}
                view={calendar.data}
                today={today}
                weekStartsOn={weekStartsOn}
                weekendDays={weekendDays}
              />
              <p className="text-muted-foreground flex flex-wrap gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="bg-primary-soft inline-block size-3 rounded" />
                  Approved
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="border-tertiary-strong inline-block size-3 rounded border border-dashed"
                  />
                  Pending
                </span>
                <span>½ = half day</span>
              </p>
            </div>
          ) : (
            <ListView view={calendar.data} month={month} />
          )}
        </div>
      )}
    </div>
  );
}
