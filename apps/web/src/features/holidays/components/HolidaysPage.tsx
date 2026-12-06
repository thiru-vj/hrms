'use client';

import { useCurrentUser, useDeleteHoliday, useHolidays, usePermission } from '@hrms/app-core';
import type { Holiday } from '@hrms/domain';
import {
  Badge,
  Button,
  IconButton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@hrms/ui-web';
import { formatDate, toIsoDate } from '@hrms/shared-utils';
import { ChevronLeft, ChevronRight, PartyPopper, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  QueryBoundary,
} from '@/shared/components';
import { HolidayFormDrawer } from './HolidayFormDrawer';
import { HOLIDAY_TYPE_LABEL, HOLIDAY_TYPE_TONE } from './holiday-labels';
import { YearCalendar } from './YearCalendar';

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

/** `?year=2027` in the URL; the current year is the default and stays out of the URL. */
function useYearParam(currentYear: number): [number, (year: number) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = Number(searchParams.get('year'));
  const year = Number.isInteger(raw) && raw >= MIN_YEAR && raw <= MAX_YEAR ? raw : currentYear;
  const search = searchParams.toString();
  const setYear = useCallback(
    (next: number) => {
      const params = new URLSearchParams(search);
      if (next === currentYear) params.delete('year');
      else params.set('year', String(next));
      const qs = params.toString();
      router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
    },
    [currentYear, pathname, router, search],
  );
  return [year, setYear];
}

function HolidayList({
  holidays,
  year,
  canManage,
  onEdit,
  onDelete,
}: {
  holidays: readonly Holiday[];
  year: number;
  canManage: boolean;
  onEdit: (holiday: Holiday) => void;
  onDelete: (holiday: Holiday) => void;
}) {
  return (
    <div className="border-border bg-surface overflow-x-auto rounded-lg border">
      <Table>
        <TableCaption className="sr-only">Holidays in {year}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Holiday</TableHead>
            <TableHead>Type</TableHead>
            {canManage ? (
              <TableHead className="w-24 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {holidays.map((h) => (
            <TableRow key={h.id}>
              <TableCell className="whitespace-nowrap tabular-nums">
                {formatDate(h.date, { style: 'full' })}
              </TableCell>
              <TableCell>
                <p className="text-foreground font-medium">{h.name}</p>
                {h.description ? (
                  <p className="text-muted-foreground text-xs">{h.description}</p>
                ) : null}
              </TableCell>
              <TableCell>
                <Badge tone={HOLIDAY_TYPE_TONE[h.type]}>{HOLIDAY_TYPE_LABEL[h.type]}</Badge>
              </TableCell>
              {canManage ? (
                <TableCell className="text-right whitespace-nowrap">
                  <IconButton
                    size="sm"
                    aria-label={`Edit ${h.name}`}
                    onClick={() => {
                      onEdit(h);
                    }}
                  >
                    <Pencil aria-hidden />
                  </IconButton>
                  <IconButton
                    size="sm"
                    aria-label={`Delete ${h.name}`}
                    onClick={() => {
                      onDelete(h);
                    }}
                  >
                    <Trash2 aria-hidden />
                  </IconButton>
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** `/holidays`: the year's holidays as a calendar and a list; admins add, edit and delete. */
export function HolidaysPage() {
  const user = useCurrentUser();
  const today = toIsoDate(new Date(), user?.timeZone ?? 'UTC');
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useYearParam(currentYear);
  const canManage = usePermission('holiday:manage');
  const holidays = useHolidays({ year });
  const remove = useDeleteHoliday();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Holiday | null>(null);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const [shownDeleting, setShownDeleting] = useState<Holiday | null>(null);
  if (deleting !== null && deleting !== shownDeleting) setShownDeleting(deleting);

  const defaultDate = year === currentYear ? today : `${year}-01-01`;
  const upcoming = (holidays.data ?? []).filter((h) => h.date >= today).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Holidays"
        description="Company holidays are not counted as leave days and have no attendance."
        actions={
          canManage ? (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus aria-hidden />
              Add holiday
            </Button>
          ) : null
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Year" className="flex items-center gap-1">
          <IconButton
            aria-label="Previous year"
            disabled={year <= MIN_YEAR}
            onClick={() => {
              setYear(year - 1);
            }}
          >
            <ChevronLeft aria-hidden />
          </IconButton>
          <p
            aria-live="polite"
            className="text-foreground w-16 text-center text-lg font-semibold tabular-nums"
          >
            {year}
          </p>
          <IconButton
            aria-label="Next year"
            disabled={year >= MAX_YEAR}
            onClick={() => {
              setYear(year + 1);
            }}
          >
            <ChevronRight aria-hidden />
          </IconButton>
        </div>
        {year !== currentYear ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setYear(currentYear);
            }}
          >
            This year
          </Button>
        ) : null}
        {holidays.data ? (
          <p className="text-muted-foreground text-sm">
            {holidays.data.length} {holidays.data.length === 1 ? 'holiday' : 'holidays'}
            {year === currentYear ? `, ${upcoming} still to come` : ''}
          </p>
        ) : null}
      </div>
      <QueryBoundary query={holidays} loading={<LoadingState label="Loading holidays" lines={6} />}>
        {(rows) => (
          <div className="grid gap-6 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <YearCalendar year={year} holidays={rows} today={today} />
            <section aria-labelledby="holiday-list-heading" className="space-y-3">
              <h2 id="holiday-list-heading" className="text-foreground text-lg font-semibold">
                Holiday list
              </h2>
              {rows.length === 0 ? (
                <EmptyState
                  icon={PartyPopper}
                  title={`No holidays in ${year}`}
                  description={canManage ? 'Add the company holidays for this year.' : undefined}
                  bordered
                />
              ) : (
                <HolidayList
                  holidays={rows}
                  year={year}
                  canManage={canManage}
                  onEdit={(h) => {
                    setEditing(h);
                    setFormOpen(true);
                  }}
                  onDelete={setDeleting}
                />
              )}
            </section>
          </div>
        )}
      </QueryBoundary>
      {canManage ? (
        <>
          <HolidayFormDrawer
            open={formOpen}
            onOpenChange={setFormOpen}
            holiday={editing}
            defaultDate={defaultDate}
          />
          <ConfirmDialog
            open={deleting !== null}
            onOpenChange={(open) => {
              if (!open) setDeleting(null);
            }}
            title={`Delete ${shownDeleting?.name ?? 'holiday'}?`}
            description="The day becomes a normal workday again: leave requests on it start counting it, and attendance is expected."
            confirmLabel="Delete"
            variant="destructive"
            onConfirm={async () => {
              if (!shownDeleting) return;
              await remove.mutateAsync(shownDeleting.id);
              toast.success(`Deleted ${shownDeleting.name}`);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
