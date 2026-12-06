'use client';

import type { AuditLog } from '@hrms/domain';
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@hrms/ui-web';
import { formatDateTime } from '@hrms/shared-utils';
import { History } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { CorrelationId } from '@/shared/components';
import { changesToSnapshots } from '../lib/json-diff';
import { actionLabel, actionTone, channelLabel, entityTypeLabel } from '../lib/labels';
import { JsonDiff } from './JsonDiff';

export interface AuditDetailSheetProps {
  log: AuditLog | null;
  onOpenChange: (open: boolean) => void;
  timeZone: string;
  /** "Show history of this record": filter the trail to this entity. */
  onShowEntityHistory?: (log: AuditLog) => void;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** One audit entry: who, what, when, where from, and the before / after diff. */
export function AuditDetailSheet({
  log,
  onOpenChange,
  timeZone,
  onShowEntityHistory,
}: AuditDetailSheetProps) {
  return (
    <Sheet open={log !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-2xl">
        {log ? (
          <AuditDetail log={log} timeZone={timeZone} onShowEntityHistory={onShowEntityHistory} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function AuditDetail({
  log,
  timeZone,
  onShowEntityHistory,
}: {
  log: AuditLog;
  timeZone: string;
  onShowEntityHistory: AuditDetailSheetProps['onShowEntityHistory'];
}) {
  const snapshots = useMemo(() => changesToSnapshots(log.changes), [log.changes]);
  return (
    <>
      <SheetHeader className="border-border border-b pr-12">
        <div className="flex flex-wrap items-center gap-2">
          <SheetTitle>{actionLabel(log.action)}</SheetTitle>
          <Badge tone={actionTone(log.action)}>{log.action}</Badge>
          {log.override ? <Badge tone="warning">Admin override</Badge> : null}
        </div>
        <SheetDescription>
          {entityTypeLabel(log.entityType)}
          {log.entityLabel ? ` · ${log.entityLabel}` : ''}
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        <section aria-labelledby="audit-detail-summary">
          <h3 id="audit-detail-summary" className="sr-only">
            Summary
          </h3>
          <dl className="divide-border divide-y">
            <Field label="When">
              <time dateTime={log.occurredAt}>
                {formatDateTime(log.occurredAt, { timeZone, style: 'long' })}
              </time>
            </Field>
            <Field label="Actor">
              {log.actor ? log.actor.name : <span className="text-muted-foreground">System</span>}
            </Field>
            <Field label="Channel">{channelLabel(log.channel)}</Field>
            <Field label="Record">
              <span className="flex flex-wrap items-center gap-2">
                <span>{entityTypeLabel(log.entityType)}</span>
                <code className="bg-elevated rounded px-1.5 py-0.5 font-mono text-xs">
                  {log.entityId}
                </code>
                {onShowEntityHistory ? (
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
                    onClick={() => {
                      onShowEntityHistory(log);
                    }}
                  >
                    <History aria-hidden />
                    Show history
                  </Button>
                ) : null}
              </span>
            </Field>
            {log.ipAddress ? <Field label="IP address">{log.ipAddress}</Field> : null}
            {log.userAgent ? (
              <Field label="Device">
                <span className="text-muted-foreground text-xs">{log.userAgent}</span>
              </Field>
            ) : null}
          </dl>
          {log.correlationId ? (
            <CorrelationId value={log.correlationId} className="mt-3 justify-start" />
          ) : null}
        </section>

        <section aria-labelledby="audit-detail-changes" className="space-y-2">
          <h3 id="audit-detail-changes" className="text-foreground text-sm font-semibold">
            Changes
          </h3>
          {log.changes.length === 0 ? (
            <p className="text-muted-foreground text-sm">No field changes were recorded.</p>
          ) : (
            <JsonDiff
              before={snapshots.before}
              after={snapshots.after}
              label={`Changes to ${log.entityLabel ?? log.entityId}`}
            />
          )}
        </section>
      </div>
    </>
  );
}
