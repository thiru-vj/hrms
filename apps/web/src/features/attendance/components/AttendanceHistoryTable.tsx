'use client';

import type { AttendanceDay, IsoDate } from '@hrms/domain';
import { formatDate, formatDuration } from '@hrms/shared-utils';
import {
  Badge,
  Button,
  StatusBadge,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@hrms/ui-web';
import { statusStyle, timeIn } from '../lib/status';

export interface AttendanceHistoryTableProps {
  days: readonly AttendanceDay[];
  today: IsoDate;
  timeZone: string;
  label: string;
  onRequestCorrection?: (date: IsoDate) => void;
}

/** Day-by-day history for one month, newest first (future days left out). */
export function AttendanceHistoryTable({
  days,
  today,
  timeZone,
  label,
  onRequestCorrection,
}: AttendanceHistoryTableProps) {
  const rows = days.filter((d) => d.date <= today).reverse();
  return (
    <div className="border-border overflow-x-auto rounded-md border">
      <Table>
        <TableCaption className="sr-only">{label}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Check-in</TableHead>
            <TableHead>Check-out</TableHead>
            <TableHead className="text-right">Worked</TableHead>
            <TableHead>Notes</TableHead>
            {onRequestCorrection ? (
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="text-muted-foreground py-6 text-center">
                No days to show for this month yet.
              </TableCell>
            </TableRow>
          ) : null}
          {rows.map((day) => {
            const style = statusStyle(day.status);
            return (
              <TableRow key={day.date}>
                <TableCell className="whitespace-nowrap">
                  {formatDate(day.date, { style: 'medium' })}
                </TableCell>
                <TableCell>
                  <StatusBadge tone={style.tone} icon={style.icon} label={style.label} />
                </TableCell>
                <TableCell className="tabular-nums">{timeIn(day.checkInAt, timeZone)}</TableCell>
                <TableCell className="tabular-nums">{timeIn(day.checkOutAt, timeZone)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {day.workedMinutes > 0 ? formatDuration(day.workedMinutes) : '—'}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {day.lateMinutes > 0 ? (
                      <Badge tone="warning">Late {formatDuration(day.lateMinutes)}</Badge>
                    ) : null}
                    {day.earlyDepartureMinutes > 0 ? (
                      <Badge tone="warning">
                        Left {formatDuration(day.earlyDepartureMinutes)} early
                      </Badge>
                    ) : null}
                    {day.missingCheckout ? <Badge tone="danger">Missing check-out</Badge> : null}
                    {day.holiday ? <Badge tone="neutral">{day.holiday.name}</Badge> : null}
                    {day.leave ? <Badge tone="primary">{day.leave.leaveTypeName}</Badge> : null}
                    {day.hasPendingCorrection ? (
                      <Badge tone="warning">Correction pending</Badge>
                    ) : null}
                  </div>
                </TableCell>
                {onRequestCorrection ? (
                  <TableCell className="text-right">
                    {day.date < today && !day.hasPendingCorrection ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          onRequestCorrection(day.date);
                        }}
                      >
                        Request correction
                        <span className="sr-only"> for {formatDate(day.date)}</span>
                      </Button>
                    ) : null}
                  </TableCell>
                ) : null}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
