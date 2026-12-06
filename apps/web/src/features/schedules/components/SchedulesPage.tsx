'use client';

import { useSchedules, useUpdateSchedule } from '@hrms/app-core';
import type { WorkSchedule } from '@hrms/domain';
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusBadge,
  cn,
  toast,
} from '@hrms/ui-web';
import { CalendarClock, Pencil, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  QueryBoundary,
} from '@/shared/components';
import { ScheduleFormDrawer } from './ScheduleFormDrawer';
import { WEEKDAY_OPTIONS, describeWorkingDays, formatDuration, shiftMinutes } from './weekdays';

function ScheduleCard({
  schedule,
  onEdit,
  onMakeDefault,
}: {
  schedule: WorkSchedule;
  onEdit: () => void;
  onMakeDefault: () => void;
}) {
  const overnight = schedule.endTime <= schedule.startTime;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {schedule.name}
          {schedule.isDefault ? <StatusBadge tone="primary" label="Default" icon={Star} /> : null}
        </CardTitle>
        <CardDescription>
          {schedule.startTime}–{schedule.endTime}
          {overnight ? ' (next day)' : ''} ·{' '}
          {formatDuration(shiftMinutes(schedule.startTime, schedule.endTime))} ·{' '}
          {schedule.graceMinutes} min grace
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${schedule.name}`}>
            <Pencil aria-hidden />
            Edit
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
            Working days: {describeWorkingDays(schedule.workingDays)}
          </p>
          <ul className="flex flex-wrap gap-1" aria-label={`Working days of ${schedule.name}`}>
            {WEEKDAY_OPTIONS.map((day) => {
              const working = schedule.workingDays.includes(day.value);
              return (
                <li
                  key={day.value}
                  className={cn(
                    'rounded-md border px-2 py-1 text-xs',
                    working
                      ? 'border-primary bg-primary-soft text-primary font-medium'
                      : 'border-border text-muted-foreground line-through',
                  )}
                >
                  <span aria-hidden>{day.short}</span>
                  <span className="sr-only">
                    {day.long}: {working ? 'working day' : 'day off'}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="neutral">
            {schedule.assignedCount} {schedule.assignedCount === 1 ? 'employee' : 'employees'}
          </Badge>
          {schedule.isDefault ? null : (
            <Button variant="outline" size="sm" onClick={onMakeDefault}>
              <Star aria-hidden />
              Make default
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** `/settings/schedules` (admin): work schedules and the company default. */
export function SchedulesPage() {
  const schedules = useSchedules();
  const update = useUpdateSchedule();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkSchedule | null>(null);
  const [defaultTarget, setDefaultTarget] = useState<WorkSchedule | null>(null);
  const [shownTarget, setShownTarget] = useState<WorkSchedule | null>(null);
  if (defaultTarget !== null && defaultTarget !== shownTarget) setShownTarget(defaultTarget);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Work schedules"
        description="Working hours and days used by attendance (lateness, absences) and leave (which days count)."
        actions={
          <Button onClick={openCreate}>
            <Plus aria-hidden />
            New schedule
          </Button>
        }
      />
      <QueryBoundary
        query={schedules}
        loading={<LoadingState label="Loading schedules" lines={4} />}
        isEmpty={(rows) => rows.length === 0}
        empty={
          <EmptyState
            icon={CalendarClock}
            title="No work schedules yet"
            description="Create the first schedule; it becomes the company default."
            action={<Button onClick={openCreate}>New schedule</Button>}
            bordered
          />
        }
      >
        {(rows) => (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Work schedules">
            {rows.map((schedule) => (
              <li key={schedule.id}>
                <ScheduleCard
                  schedule={schedule}
                  onEdit={() => {
                    setEditing(schedule);
                    setFormOpen(true);
                  }}
                  onMakeDefault={() => {
                    setDefaultTarget(schedule);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
      <ScheduleFormDrawer open={formOpen} onOpenChange={setFormOpen} schedule={editing} />
      <ConfirmDialog
        open={defaultTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDefaultTarget(null);
        }}
        title={`Make ${shownTarget?.name ?? 'this schedule'} the default?`}
        description="New employees get the default schedule. Employees already on another schedule keep it."
        confirmLabel="Make default"
        onConfirm={async () => {
          if (!shownTarget) return;
          const { id, version, name, startTime, endTime, graceMinutes, workingDays } = shownTarget;
          await update.mutateAsync({
            id,
            input: {
              name,
              startTime,
              endTime,
              graceMinutes,
              workingDays,
              isDefault: true,
              version,
            },
          });
          toast.success(`${name} is now the default schedule`);
        }}
      />
    </div>
  );
}
