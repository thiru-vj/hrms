'use client';

import { useApprovalContext, useApproveLeave, useRejectLeave } from '@hrms/app-core';
import type { ApprovalContext, LeaveRequestId } from '@hrms/domain';
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  StatusBadge,
  toast,
} from '@hrms/ui-web';
import { Check, ShieldAlert, Users, X } from 'lucide-react';
import { useState } from 'react';
import {
  LeaveRequestDetails,
  LeaveStatusBadge,
  formatLeaveDays,
  formatLeaveRange,
} from '@/features/leave';
import { ConfirmDialog, QueryBoundary } from '@/shared/components';

function ContextBody({ context }: { context: ApprovalContext }) {
  const { balance, teamOverlaps } = context;
  return (
    <div className="space-y-6">
      <LeaveRequestDetails request={context.request} />
      <section aria-labelledby="approval-balance" className="space-y-2">
        <h3 id="approval-balance" className="text-foreground text-sm font-semibold">
          {context.request.employee.fullName}’s {context.request.leaveType.name} balance
        </h3>
        {balance ? (
          <dl className="grid grid-cols-4 gap-2 text-sm">
            {(
              [
                ['Available', balance.available],
                ['Pending', balance.pending],
                ['Used', balance.used],
                ['Entitled', balance.entitled + balance.carriedForward + balance.adjusted],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="bg-surface border-border rounded-md border p-2">
                <dt className="text-muted-foreground text-xs">{label}</dt>
                <dd className="text-foreground font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground text-sm">No balance is tracked for this type.</p>
        )}
      </section>
      <section aria-labelledby="approval-overlap" className="space-y-2">
        <h3
          id="approval-overlap"
          className="text-foreground flex items-center gap-1.5 text-sm font-semibold"
        >
          <Users aria-hidden className="size-4" />
          Team members away at the same time
        </h3>
        {teamOverlaps.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nobody else on the team is away then.</p>
        ) : (
          <ul className="divide-border border-border divide-y rounded-md border">
            {teamOverlaps.map((e) => (
              <li key={e.requestId} className="flex flex-wrap items-center gap-2 p-2 text-sm">
                <span className="text-foreground min-w-0 flex-1">
                  {e.employee.fullName}
                  <span className="text-muted-foreground block text-xs">
                    {e.leaveType.name} · {formatLeaveRange(e)} · {formatLeaveDays(e.totalDays)}
                  </span>
                </span>
                <LeaveStatusBadge status={e.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export interface ApprovalDetailSheetProps {
  requestId: LeaveRequestId | null;
  onClose: () => void;
}

/** Detail panel of the queue: request, applicant balance, team overlap, approve / reject. */
export function ApprovalDetailSheet({ requestId, onClose }: ApprovalDetailSheetProps) {
  const context = useApprovalContext(requestId);
  const approve = useApproveLeave();
  const reject = useRejectLeave();
  const [dialog, setDialog] = useState<'approve' | 'reject' | null>(null);
  const data = context.data;

  return (
    <>
      <Sheet
        open={requestId !== null}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
          <SheetHeader className="border-border border-b pr-12">
            <SheetTitle>Review leave request</SheetTitle>
            <SheetDescription>
              {data
                ? `${data.request.employee.fullName} · ${data.request.leaveType.name}`
                : 'Loading request'}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-6 p-4">
            <QueryBoundary query={context}>
              {(ctx) => (
                <>
                  <ContextBody context={ctx} />
                  {ctx.canAct ? (
                    <div className="space-y-3">
                      {ctx.isOverride ? (
                        <StatusBadge
                          tone="warning"
                          icon={ShieldAlert}
                          label="You would act in place of the reporting manager (override)"
                        />
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={() => {
                            setDialog('approve');
                          }}
                        >
                          <Check aria-hidden />
                          Approve
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            setDialog('reject');
                          }}
                        >
                          <X aria-hidden />
                          Reject
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      {ctx.request.status === 'PENDING'
                        ? 'This request is waiting for another approver.'
                        : 'This request has been decided.'}
                    </p>
                  )}
                </>
              )}
            </QueryBoundary>
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={dialog === 'approve'}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title="Approve this request?"
        description={
          data
            ? `${data.request.employee.fullName}: ${data.request.leaveType.name}, ${formatLeaveRange(data.request)}.`
            : undefined
        }
        confirmLabel="Approve"
        reason={{
          label: 'Comment',
          required: false,
          placeholder: 'Optional note to the applicant',
        }}
        onConfirm={async (comment) => {
          if (!data) return;
          const after = await approve.mutateAsync({
            id: data.request.id,
            input: { comment: comment === '' ? null : comment, version: data.request.version },
          });
          toast.success(
            after.status === 'APPROVED' ? 'Leave approved' : 'Approved; sent to the next step',
          );
          setDialog(null);
          onClose();
        }}
      />
      <ConfirmDialog
        open={dialog === 'reject'}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title="Reject this request?"
        description="The applicant sees your comment. The reserved days go back to their balance."
        confirmLabel="Reject"
        variant="destructive"
        reason={{ label: 'Comment', required: true, placeholder: 'Why is it rejected?' }}
        onConfirm={async (comment) => {
          if (!data) return;
          await reject.mutateAsync({
            id: data.request.id,
            input: { comment, version: data.request.version },
          });
          toast.success('Leave rejected');
          setDialog(null);
          onClose();
        }}
      />
    </>
  );
}
