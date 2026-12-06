'use client';

import { useCheckIn, useCheckOut, useTodayAttendance } from '@hrms/app-core';
import type { TodayAttendance } from '@hrms/domain';
import { formatDate, formatDuration, formatTime } from '@hrms/shared-utils';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Spinner,
  StatusBadge,
  toast,
} from '@hrms/ui-web';
import { LogIn, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LoadingState, QueryBoundary } from '@/shared/components';
import { useAppErrorToast } from '@/shared/hooks';
import { statusStyle, timeIn } from '../lib/status';

/**
 * "Now" on the server's clock: anchored to `serverNow` when the data arrived, then ticking
 * with the browser clock every second (so the demo's fixed or shifted clock is respected).
 */
function useServerNow(serverNow: string, receivedAt: number): number {
  const offset = Date.parse(serverNow) - receivedAt;
  const [clientNow, setClientNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setClientNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return Math.max(clientNow, receivedAt) + offset;
}

/** `h:mm:ss` for a running timer. */
function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h)}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function DayNote({ today }: { today: TodayAttendance }) {
  if (today.holiday) return <>Holiday: {today.holiday.name}</>;
  if (today.leave) {
    return (
      <>
        On leave ({today.leave.leaveTypeName}
        {today.leave.portion < 1 ? ', half day' : ''})
      </>
    );
  }
  if (!today.isWorkingDay) return <>Not a working day</>;
  return null;
}

function CheckInCardBody({ today, receivedAt }: { today: TodayAttendance; receivedAt: number }) {
  const now = useServerNow(today.serverNow, receivedAt);
  const checkIn = useCheckIn();
  const checkOut = useCheckOut();
  const showError = useAppErrorToast();
  const { record, schedule, zoneId } = today;
  const pending = checkIn.isPending || checkOut.isPending;
  const style = statusStyle(record?.checkInAt ? record.status : null);
  const running = record?.checkInAt && !record.checkOutAt;
  const workedMs = record?.checkInAt
    ? (record.checkOutAt ? Date.parse(record.checkOutAt) : now) - Date.parse(record.checkInAt)
    : 0;

  const onCheckIn = () => {
    checkIn.mutate(undefined, {
      onSuccess: (r) => {
        toast.success('Checked in', { description: `At ${timeIn(r.checkInAt, zoneId)}.` });
      },
      onError: (error) => showError(error, { title: 'Could not check in' }),
    });
  };
  const onCheckOut = () => {
    checkOut.mutate(undefined, {
      onSuccess: (r) => {
        toast.success('Checked out', {
          description: `Worked ${formatDuration(r.workedMinutes)} today.`,
        });
      },
      onError: (error) => showError(error, { title: 'Could not check out' }),
    });
  };

  return (
    <CardContent className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="space-y-3">
        <div>
          <p
            className="text-foreground text-4xl font-semibold tracking-tight tabular-nums"
            aria-live="off"
            data-testid="live-clock"
          >
            {formatTime(new Date(now), { timeZone: zoneId })}
          </p>
          <p className="text-muted-foreground text-sm">
            {formatDate(today.date, { style: 'full' })} · {zoneId}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={style.tone}
            icon={style.icon}
            label={record?.checkInAt ? style.label : 'Not checked in'}
          />
          {record && record.lateMinutes > 0 ? (
            <Badge tone="warning">Late by {formatDuration(record.lateMinutes)}</Badge>
          ) : null}
          {record && record.earlyDepartureMinutes > 0 ? (
            <Badge tone="warning">Left {formatDuration(record.earlyDepartureMinutes)} early</Badge>
          ) : null}
          <span className="text-muted-foreground text-sm">
            <DayNote today={today} />
          </span>
        </div>
        <dl className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Check-in</dt>
            <dd className="text-foreground font-medium tabular-nums">
              {timeIn(record?.checkInAt, zoneId)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Check-out</dt>
            <dd className="text-foreground font-medium tabular-nums">
              {timeIn(record?.checkOutAt, zoneId)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Worked</dt>
            <dd className="text-foreground font-medium tabular-nums" data-testid="worked">
              {running ? formatElapsed(workedMs) : formatDuration(record?.workedMinutes ?? 0)}
            </dd>
          </div>
        </dl>
        {schedule ? (
          <p className="text-muted-foreground text-xs">
            Schedule: {schedule.name}, {schedule.startTime}–{schedule.endTime} (
            {schedule.graceMinutes} min grace)
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 sm:items-end">
        {today.canCheckIn ? (
          <Button size="lg" onClick={onCheckIn} disabled={pending} aria-busy={checkIn.isPending}>
            {checkIn.isPending ? <Spinner size="sm" label="Checking in" /> : <LogIn aria-hidden />}
            Check in
          </Button>
        ) : null}
        {today.canCheckOut ? (
          <Button
            size="lg"
            variant="secondary-outline"
            onClick={onCheckOut}
            disabled={pending}
            aria-busy={checkOut.isPending}
          >
            {checkOut.isPending ? (
              <Spinner size="sm" label="Checking out" />
            ) : (
              <LogOut aria-hidden />
            )}
            Check out
          </Button>
        ) : null}
        {!today.canCheckIn && !today.canCheckOut ? (
          <p className="text-muted-foreground text-sm">You are done for today.</p>
        ) : null}
      </div>
    </CardContent>
  );
}

/** Today's check-in / check-out with a live clock in the employee's zone (B18). */
export function CheckInCard() {
  const query = useTodayAttendance();
  return (
    <Card aria-labelledby="check-in-title">
      <CardHeader>
        <CardTitle id="check-in-title">Today</CardTitle>
        <CardDescription>Check in when you start and check out when you finish.</CardDescription>
      </CardHeader>
      <QueryBoundary
        query={query}
        loading={
          <CardContent>
            <LoadingState label="Loading today's attendance" />
          </CardContent>
        }
      >
        {(today) => <CheckInCardBody today={today} receivedAt={query.dataUpdatedAt} />}
      </QueryBoundary>
    </Card>
  );
}
