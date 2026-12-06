'use client';

import type { LeaveRequest } from '@hrms/domain';
import { formatDateTime } from '@hrms/shared-utils';
import { StatusBadge } from '@hrms/ui-web';
import { Send } from 'lucide-react';
import {
  APPROVER_TYPE_LABEL,
  STEP_STATUS_ICON,
  STEP_STATUS_LABEL,
  STEP_STATUS_TONE,
  stepActorLabel,
} from '../leave-format';

export interface LeaveTimelineProps {
  request: LeaveRequest;
  /** Zone for instants (the viewer's zone). */
  timeZone: string;
}

/** Submission → approval steps → cancellation, as an ordered list (ApprovalTimeline, doc 08). */
export function LeaveTimeline({ request, timeZone }: LeaveTimelineProps) {
  const when = (instant: string) => formatDateTime(instant, { timeZone, style: 'medium' });
  return (
    <ol aria-label="Request timeline" className="border-border space-y-4 border-l pl-4">
      <li className="relative">
        <span
          aria-hidden
          className="bg-primary absolute top-1.5 -left-[21px] size-2.5 rounded-full"
        />
        <p className="text-foreground flex items-center gap-1.5 text-sm font-medium">
          <Send aria-hidden className="size-3.5" />
          Submitted by {request.employee.fullName}
        </p>
        <p className="text-muted-foreground text-xs">{when(request.submittedAt)}</p>
      </li>
      {request.approvalSteps.map((step) => (
        <li key={step.id} className="relative">
          <span
            aria-hidden
            className="bg-border absolute top-1.5 -left-[21px] size-2.5 rounded-full"
          />
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-foreground text-sm font-medium">
              Step {step.stepOrder}: {APPROVER_TYPE_LABEL[step.approverType]}
            </p>
            <StatusBadge
              tone={STEP_STATUS_TONE[step.status]}
              label={STEP_STATUS_LABEL[step.status]}
              icon={STEP_STATUS_ICON[step.status]}
            />
            {step.override ? <StatusBadge tone="primary" label="Admin override" /> : null}
          </div>
          <p className="text-muted-foreground text-xs">
            {stepActorLabel(step)}
            {step.actedAt ? ` · ${when(step.actedAt)}` : ''}
          </p>
          {step.comment ? (
            <p className="text-foreground bg-elevated mt-1 rounded-md px-2 py-1 text-sm">
              “{step.comment}”
            </p>
          ) : null}
        </li>
      ))}
      {request.cancelledAt ? (
        <li className="relative">
          <span
            aria-hidden
            className="bg-border absolute top-1.5 -left-[21px] size-2.5 rounded-full"
          />
          <p className="text-foreground text-sm font-medium">Cancelled</p>
          <p className="text-muted-foreground text-xs">
            {when(request.cancelledAt)}
            {request.cancellationReason ? ` · “${request.cancellationReason}”` : ''}
          </p>
        </li>
      ) : null}
    </ol>
  );
}
