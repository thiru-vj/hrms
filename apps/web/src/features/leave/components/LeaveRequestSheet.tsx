'use client';

import { useLeaveRequest } from '@hrms/app-core';
import type { LeaveRequest, LeaveRequestId } from '@hrms/domain';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@hrms/ui-web';
import type { ReactNode } from 'react';
import { QueryBoundary } from '@/shared/components';
import { useViewerClock } from '../hooks/useViewerClock';
import { formatLeaveDays, formatLeaveRange } from '../leave-format';
import { LeaveStatusBadge } from './LeaveStatusBadge';
import { LeaveTimeline } from './LeaveTimeline';

/** Summary + timeline of one request. */
export function LeaveRequestDetails({ request }: { request: LeaveRequest }) {
  const { timeZone } = useViewerClock();
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground text-xs">Type</dt>
          <dd className="text-foreground">{request.leaveType.name}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Status</dt>
          <dd>
            <LeaveStatusBadge status={request.status} />
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Dates</dt>
          <dd className="text-foreground">{formatLeaveRange(request)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Days</dt>
          <dd className="text-foreground tabular-nums">{formatLeaveDays(request.totalDays)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-muted-foreground text-xs">Reason</dt>
          <dd className="text-foreground whitespace-pre-line">{request.reason}</dd>
        </div>
      </dl>
      <section aria-labelledby={`timeline-${request.id}`} className="space-y-2">
        <h3 id={`timeline-${request.id}`} className="text-foreground text-sm font-semibold">
          Timeline
        </h3>
        <LeaveTimeline request={request} timeZone={timeZone} />
      </section>
    </div>
  );
}

export interface LeaveRequestSheetProps {
  requestId: LeaveRequestId | null;
  onClose: () => void;
  /** Extra actions under the details (e.g. Cancel). */
  actions?: (request: LeaveRequest) => ReactNode;
}

/** Side panel showing one leave request with its status timeline. */
export function LeaveRequestSheet({ requestId, onClose, actions }: LeaveRequestSheetProps) {
  const query = useLeaveRequest(requestId);
  return (
    <Sheet
      open={requestId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader className="border-border border-b pr-12">
          <SheetTitle>Leave request</SheetTitle>
          <SheetDescription>
            {query.data
              ? `${query.data.employee.fullName} · ${query.data.leaveType.name}`
              : 'Loading request'}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-5 p-4">
          <QueryBoundary query={query}>
            {(request) => (
              <>
                <LeaveRequestDetails request={request} />
                {actions ? <div className="flex flex-wrap gap-2">{actions(request)}</div> : null}
              </>
            )}
          </QueryBoundary>
        </div>
      </SheetContent>
    </Sheet>
  );
}
