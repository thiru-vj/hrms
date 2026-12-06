'use client';

import type { Holiday } from '@hrms/domain';
import { cn } from '@hrms/ui-web';
import { eachDay, formatDate, isoWeekday, monthRange } from '@hrms/shared-utils';
import { useMemo } from 'react';

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const MONTH_FORMAT = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });

export interface YearCalendarProps {
  year: number;
  holidays: readonly Holiday[];
  /** Today in the user's zone (`YYYY-MM-DD`), outlined in the grid. */
  today?: string;
  className?: string;
}

/**
 * Twelve month grids (Monday first) with the holidays marked. Holiday days carry the name
 * in their accessible label and a legend explains the two marks, so color is not the only
 * signal; the list next to it is the full, readable source.
 */
export function YearCalendar({ year, holidays, today, className }: YearCalendarProps) {
  const byDate = useMemo(() => new Map(holidays.map((h) => [h.date, h])), [holidays]);
  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => {
        const month = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`;
        const { from, to } = monthRange(month);
        return { month, days: eachDay(from, to), lead: isoWeekday(from) - 1 };
      }),
    [year],
  );

  return (
    <div className={cn('space-y-3', className)}>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {months.map(({ month, days, lead }) => {
          const title = MONTH_FORMAT.format(new Date(`${month}-01T00:00:00Z`));
          return (
            <section
              key={month}
              aria-label={`${title} ${year}`}
              className="border-border bg-surface rounded-lg border p-3"
            >
              <h3 className="text-foreground mb-2 text-sm font-semibold">{title}</h3>
              <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
                {WEEKDAY_INITIALS.map((initial, i) => (
                  <span key={i} aria-hidden className="text-muted-foreground py-0.5 font-medium">
                    {initial}
                  </span>
                ))}
                {Array.from({ length: lead }, (_, i) => (
                  <span key={`lead-${i}`} aria-hidden />
                ))}
                {days.map((date) => {
                  const holiday = byDate.get(date);
                  const weekend = isoWeekday(date) >= 6;
                  const day = Number(date.slice(8));
                  return (
                    <span
                      key={date}
                      {...(holiday
                        ? {
                            role: 'img',
                            'aria-label': `${formatDate(date, { style: 'medium' })}: ${holiday.name}${
                              holiday.type === 'OPTIONAL' ? ' (optional)' : ''
                            }`,
                            title: holiday.name,
                          }
                        : { 'aria-hidden': true })}
                      className={cn(
                        'flex aspect-square items-center justify-center rounded-md tabular-nums',
                        weekend && !holiday && 'text-muted-foreground',
                        holiday?.type === 'PUBLIC' &&
                          'bg-primary text-primary-foreground font-semibold',
                        holiday?.type === 'OPTIONAL' &&
                          'border-primary text-primary border border-dashed font-semibold',
                        date === today && 'ring-ring ring-2',
                      )}
                    >
                      {day}
                    </span>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <ul className="text-muted-foreground flex flex-wrap gap-4 text-xs" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="bg-primary size-3 rounded-sm" />
          Company holiday
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="border-primary size-3 rounded-sm border border-dashed" />
          Optional holiday
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="ring-ring size-3 rounded-sm ring-2" />
          Today
        </li>
      </ul>
    </div>
  );
}
