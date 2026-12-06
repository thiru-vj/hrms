'use client';

import type { AttendanceDay, IsoDate } from '@hrms/domain';
import { addDays, formatDate, isoWeekday } from '@hrms/shared-utils';
import { cn } from '@hrms/ui-web';
import { statusStyle } from '../lib/status';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface AttendanceCalendarProps {
  /** Every day of the month, in order (from `myHistory` / `employeeHistory`). */
  days: readonly AttendanceDay[];
  /** Today in the employee's zone (later days are shown as upcoming). */
  today: IsoDate;
  /** Called for a past day the user may correct. Omit to make the calendar read-only. */
  onRequestCorrection?: (date: IsoDate) => void;
  label: string;
}

function dayLabel(day: AttendanceDay): string {
  if (day.holiday) return day.holiday.name;
  if (day.leave && day.status !== 'ON_LEAVE') return `${statusStyle(day.status).label} · leave`;
  return statusStyle(day.status).label;
}

/**
 * Month grid (Mon–Sun) colored by status, with a text label in every cell so color is never
 * the only signal. Past days can open a correction request.
 */
export function AttendanceCalendar({
  days,
  today,
  onRequestCorrection,
  label,
}: AttendanceCalendarProps) {
  const first = days[0];
  if (!first) return null;
  const leading = isoWeekday(first.date) - 1;
  const cells: (AttendanceDay | null)[] = [...Array.from({ length: leading }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <div role="table" aria-label={label} className="space-y-1">
      <div role="row" className="grid grid-cols-7 gap-1">
        {WEEKDAY_LABELS.map((d) => (
          <div
            key={d}
            role="columnheader"
            className="text-muted-foreground px-1 text-center text-xs font-medium"
          >
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week, w) => (
        <div
          role="row"
          key={week.find(Boolean)?.date ?? addDays(first.date, w * 7)}
          className="grid grid-cols-7 gap-1"
        >
          {week.map((day, i) => {
            if (!day) return <div role="cell" key={`empty-${String(i)}`} aria-hidden />;
            const future = day.date > today;
            const style = statusStyle(day.status);
            const text = future ? 'Upcoming' : dayLabel(day);
            const correctable = !future && day.date < today && onRequestCorrection !== undefined;
            const flags = [
              day.lateMinutes > 0 ? 'late' : null,
              day.missingCheckout ? 'missing check-out' : null,
              day.hasPendingCorrection ? 'correction pending' : null,
            ].filter(Boolean);
            const description = `${formatDate(day.date, { style: 'long' })}: ${text}${
              flags.length > 0 ? ` (${flags.join(', ')})` : ''
            }`;
            const content = (
              <>
                <span className="flex items-center justify-between gap-1">
                  <span className="text-sm font-semibold tabular-nums">
                    {Number(day.date.slice(8))}
                  </span>
                  {day.hasPendingCorrection ? (
                    <span className="text-tertiary-strong text-[10px] font-medium">Pending</span>
                  ) : null}
                </span>
                <span className="block truncate text-[11px] leading-tight">{text}</span>
                {flags.length > 0 && !day.hasPendingCorrection ? (
                  <span className="block truncate text-[10px] leading-tight font-medium">
                    {flags.join(' · ')}
                  </span>
                ) : null}
              </>
            );
            const classes = cn(
              'flex min-h-16 flex-col gap-0.5 rounded-md border p-1.5 text-left',
              future ? 'border-border text-muted-foreground border-dashed' : style.cell,
              day.date === today && 'ring-ring ring-2',
            );
            return (
              <div
                role="cell"
                key={day.date}
                aria-current={day.date === today ? 'date' : undefined}
              >
                {correctable ? (
                  <button
                    type="button"
                    className={cn(
                      classes,
                      'focus-visible:ring-ring w-full outline-none hover:opacity-90 focus-visible:ring-2',
                    )}
                    aria-label={`${description}. Request a correction`}
                    onClick={() => {
                      onRequestCorrection(day.date);
                    }}
                  >
                    {content}
                  </button>
                ) : (
                  <div className={classes}>
                    <span className="sr-only">{description}</span>
                    <span aria-hidden className="contents">
                      {content}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
