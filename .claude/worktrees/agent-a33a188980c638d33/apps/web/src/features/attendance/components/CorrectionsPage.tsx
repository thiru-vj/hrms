'use client';

import {
  useApproveCorrection,
  useCan,
  useCancelCorrection,
  useCorrections,
  useCurrentUser,
  useRejectCorrection,
  useTodayAttendance,
} from '@hrms/app-core';
import type { CorrectionSortField } from '@hrms/data-access';
import { CORRECTION_STATUSES } from '@hrms/domain';
import type { CorrectionRequest, CorrectionStatus } from '@hrms/domain';
import { instantToZonedDate } from '@hrms/shared-utils';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger, toast } from '@hrms/ui-web';
import { Check, ClipboardPen, Inbox, Undo2, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  PageHeader,
  badgeColumn,
  createActionsColumn,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, useListQueryState, type ListQueryConfig } from '@/shared/hooks';
import { CORRECTION_STATUS_STYLE, timeIn } from '../lib/status';
import { CorrectionRequestDrawer } from './CorrectionRequestDrawer';

type View = 'mine' | 'review';
interface Decision {
  kind: 'approve' | 'reject' | 'cancel';
  request: CorrectionRequest;
}

const LIST_STATE = {
  defaultSort: [{ field: 'createdAt', direction: 'desc' }],
  sortFields: ['workDate', 'createdAt', 'status', 'employeeName'],
  filters: { status: enumFilter(CORRECTION_STATUSES) },
} satisfies ListQueryConfig<CorrectionSortField>;

const STATUS_OPTIONS = CORRECTION_STATUSES.map((value) => ({
  value,
  label: CORRECTION_STATUS_STYLE[value].label,
}));

/** `09:52 → 09:30`, or just the requested time when nothing was recorded. */
function change(from: string | null, to: string | null, timeZone: string): string | null {
  if (from === to) return to ? timeIn(to, timeZone) : null;
  return `${timeIn(from, timeZone)} → ${timeIn(to, timeZone)}`;
}

function buildColumns(
  view: View,
  timeZone: string,
  onDecide: (decision: Decision) => void,
): DataTableColumnDef<CorrectionRequest>[] {
  return [
    ...(view === 'review'
      ? [
          textColumn<CorrectionRequest>({
            id: 'employeeName',
            header: 'Employee',
            accessor: (c) => c.employee.fullName,
            enableHiding: false,
            meta: { cellClassName: 'font-medium' },
          }),
        ]
      : []),
    dateColumn<CorrectionRequest>({
      id: 'workDate',
      header: 'Day',
      accessor: (c) => c.workDate,
      enableHiding: false,
    }),
    textColumn<CorrectionRequest>({
      id: 'checkIn',
      header: 'Check-in',
      accessor: (c) => change(c.originalCheckIn, c.requestedCheckIn, timeZone),
      enableSorting: false,
      meta: { cellClassName: 'tabular-nums whitespace-nowrap' },
    }),
    textColumn<CorrectionRequest>({
      id: 'checkOut',
      header: 'Check-out',
      accessor: (c) => change(c.originalCheckOut, c.requestedCheckOut, timeZone),
      enableSorting: false,
      meta: { cellClassName: 'tabular-nums whitespace-nowrap' },
    }),
    textColumn<CorrectionRequest>({
      id: 'reason',
      header: 'Reason',
      accessor: (c) => c.reason,
      enableSorting: false,
      meta: { cellClassName: 'max-w-64 truncate' },
    }),
    badgeColumn<CorrectionRequest, CorrectionStatus>({
      id: 'status',
      header: 'Status',
      accessor: (c) => c.status,
      tone: (v) => CORRECTION_STATUS_STYLE[v].tone,
      label: (v) => CORRECTION_STATUS_STYLE[v].label,
      icon: (v) => CORRECTION_STATUS_STYLE[v].icon,
    }),
    textColumn<CorrectionRequest>({
      id: 'review',
      header: 'Review',
      accessor: (c) =>
        c.reviewer ? `${c.reviewer.name}${c.reviewComment ? `: ${c.reviewComment}` : ''}` : null,
      enableSorting: false,
      meta: { cellClassName: 'max-w-64 truncate' },
    }),
    dateColumn<CorrectionRequest>({
      id: 'createdAt',
      header: 'Requested',
      accessor: (c) => c.createdAt,
      timeZone,
    }),
    createActionsColumn<CorrectionRequest>(
      (c) =>
        c.status !== 'PENDING'
          ? []
          : view === 'review'
            ? [
                {
                  label: 'Approve',
                  icon: Check,
                  onSelect: () => {
                    onDecide({ kind: 'approve', request: c });
                  },
                },
                {
                  label: 'Reject',
                  icon: X,
                  variant: 'destructive',
                  onSelect: () => {
                    onDecide({ kind: 'reject', request: c });
                  },
                },
              ]
            : [
                {
                  label: 'Withdraw',
                  icon: Undo2,
                  variant: 'destructive',
                  onSelect: () => {
                    onDecide({ kind: 'cancel', request: c });
                  },
                },
              ],
      { rowLabel: (c) => `${c.employee.fullName}, ${c.workDate}` },
    ),
  ];
}

function CorrectionList({ view, timeZone }: { view: View; timeZone: string }) {
  const { query, filters, setFilter, setQuery, reset, activeFilterCount } =
    useListQueryState(LIST_STATE);
  const list = useCorrections({
    scope: view,
    ...query,
    ...(filters.status ? { status: filters.status } : {}),
  });
  const approve = useApproveCorrection();
  const reject = useRejectCorrection();
  const cancel = useCancelCorrection();
  const [decision, setDecision] = useState<Decision | null>(null);
  const columns = useMemo(() => buildColumns(view, timeZone, setDecision), [view, timeZone]);

  const request = decision?.request;
  const who = request ? `${request.employee.fullName}’s correction for ${request.workDate}` : '';

  const confirm = async (comment: string) => {
    if (!decision || !request) return;
    const { id, version } = request;
    if (decision.kind === 'approve') {
      await approve.mutateAsync({ id, input: { comment: comment || null, version } });
      toast.success('Correction approved', { description: 'The attendance record was updated.' });
    } else if (decision.kind === 'reject') {
      await reject.mutateAsync({ id, input: { comment, version } });
      toast.success('Correction rejected');
    } else {
      await cancel.mutateAsync({ id, input: { version } });
      toast.success('Request withdrawn');
    }
  };

  return (
    <div className="space-y-4">
      <FilterBar activeCount={activeFilterCount} onClear={reset}>
        <FilterSelect
          label="Status"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            setFilter('status', value);
          }}
        />
      </FilterBar>
      <DataTable<CorrectionRequest, CorrectionSortField>
        label={view === 'review' ? 'Corrections to review' : 'My correction requests'}
        data={list.data}
        columns={columns}
        query={query}
        onQueryChange={setQuery}
        getRowId={(c) => c.id}
        isLoading={list.isPending}
        isFetching={list.isFetching && !list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={
          <EmptyState
            icon={Inbox}
            size="sm"
            titleAs="p"
            title={
              activeFilterCount > 0
                ? 'No requests match these filters'
                : view === 'review'
                  ? 'Nothing to review'
                  : 'You have not requested any corrections'
            }
          />
        }
      />
      <ConfirmDialog
        open={decision !== null}
        onOpenChange={(open) => {
          if (!open) setDecision(null);
        }}
        title={
          decision?.kind === 'approve'
            ? 'Approve this correction?'
            : decision?.kind === 'reject'
              ? 'Reject this correction?'
              : 'Withdraw this request?'
        }
        description={
          decision?.kind === 'approve'
            ? `${who}. The attendance record will be updated and its flags recalculated.`
            : decision?.kind === 'reject'
              ? `${who}. The requester will see your comment.`
              : `Your correction for ${request?.workDate ?? ''} will no longer be reviewed.`
        }
        confirmLabel={
          decision?.kind === 'approve'
            ? 'Approve'
            : decision?.kind === 'reject'
              ? 'Reject'
              : 'Withdraw'
        }
        variant={decision?.kind === 'approve' ? 'default' : 'destructive'}
        {...(decision?.kind === 'approve'
          ? { reason: { label: 'Comment', required: false } }
          : decision?.kind === 'reject'
            ? { reason: { label: 'Comment', placeholder: 'Why is this rejected?' } }
            : {})}
        onConfirm={confirm}
      >
        {request ? (
          <dl className="bg-elevated grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-md p-3 text-sm">
            <dt className="text-muted-foreground">Check-in</dt>
            <dd>{change(request.originalCheckIn, request.requestedCheckIn, timeZone) ?? '—'}</dd>
            <dt className="text-muted-foreground">Check-out</dt>
            <dd>{change(request.originalCheckOut, request.requestedCheckOut, timeZone) ?? '—'}</dd>
            <dt className="text-muted-foreground">Reason</dt>
            <dd>{request.reason}</dd>
          </dl>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}

/**
 * `/attendance/corrections`: the caller's requests and, for managers and admins, the review
 * queue (B19). The tab lives in `?view=`; switching tabs resets the list state.
 */
export function CorrectionsPage() {
  const can = useCan();
  const user = useCurrentUser();
  const today = useTodayAttendance();
  const router = useRouter();
  const searchParams = useSearchParams();
  const canReview = can('attendance:correction:review');
  const view: View = canReview && searchParams.get('view') === 'review' ? 'review' : 'mine';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const timeZone = today.data?.zoneId ?? user?.timeZone ?? 'UTC';
  const todayDate = today.data?.date ?? instantToZonedDate(new Date(), timeZone);

  const switchView = (next: string) => {
    router.replace(
      next === 'review' ? '/attendance/corrections?view=review' : '/attendance/corrections',
      {
        scroll: false,
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance corrections"
        description={
          canReview
            ? 'Your own requests, and the requests waiting for your review.'
            : 'Ask to fix a wrong or missing check-in or check-out.'
        }
        actions={
          <Button
            onClick={() => {
              setDrawerOpen(true);
            }}
          >
            <ClipboardPen aria-hidden />
            Request correction
          </Button>
        }
      />
      {canReview ? (
        <Tabs value={view} onValueChange={switchView}>
          <TabsList>
            <TabsTrigger value="mine">My requests</TabsTrigger>
            <TabsTrigger value="review">To review</TabsTrigger>
          </TabsList>
          <TabsContent value="mine" className="pt-4">
            {view === 'mine' ? <CorrectionList view="mine" timeZone={timeZone} /> : null}
          </TabsContent>
          <TabsContent value="review" className="pt-4">
            {view === 'review' ? <CorrectionList view="review" timeZone={timeZone} /> : null}
          </TabsContent>
        </Tabs>
      ) : (
        <CorrectionList view="mine" timeZone={timeZone} />
      )}
      <CorrectionRequestDrawer open={drawerOpen} onOpenChange={setDrawerOpen} today={todayDate} />
    </div>
  );
}
