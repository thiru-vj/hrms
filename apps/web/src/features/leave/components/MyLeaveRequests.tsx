'use client';

import { useCan, useCancelLeave, useLeaveTypes, useMyLeaveRequests } from '@hrms/app-core';
import type { LeaveRequestSortField } from '@hrms/data-access';
import { LEAVE_STATUSES } from '@hrms/domain';
import type { LeaveRequest, LeaveRequestId, LeaveStatus } from '@hrms/domain';
import { Button, toast } from '@hrms/ui-web';
import { Ban, CalendarPlus, Eye } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  badgeColumn,
  createActionsColumn,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, textFilter, useListQueryState } from '@/shared/hooks';
import type { ListQueryConfig } from '@/shared/hooks';
import { useViewerClock } from '../hooks/useViewerClock';
import {
  LEAVE_STATUS_ICON,
  LEAVE_STATUS_LABEL,
  LEAVE_STATUS_TONE,
  formatLeaveDays,
  formatLeaveRange,
} from '../leave-format';
import { LeaveRequestSheet } from './LeaveRequestSheet';

const SORT_FIELDS = [
  'startDate',
  'submittedAt',
  'status',
  'totalDays',
  'leaveType',
] as const satisfies readonly LeaveRequestSortField[];

const LIST_CONFIG = {
  defaultSort: [{ field: 'submittedAt', direction: 'desc' }],
  sortFields: SORT_FIELDS,
  filters: { status: enumFilter(LEAVE_STATUSES), leaveTypeId: textFilter() },
} satisfies ListQueryConfig<LeaveRequestSortField>;

const STATUS_OPTIONS = LEAVE_STATUSES.map((s) => ({ value: s, label: LEAVE_STATUS_LABEL[s] }));

/** Can the applicant still cancel this request (pending, or approved and not started)? */
export function canCancelOwn(request: LeaveRequest, today: string): boolean {
  return (
    request.status === 'PENDING' || (request.status === 'APPROVED' && today < request.startDate)
  );
}

export interface MyLeaveRequestsProps {
  onApply?: () => void;
}

/** My requests: URL-synced filters, server paging and sorting, detail + cancel. */
export function MyLeaveRequests({ onApply }: MyLeaveRequestsProps) {
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(LIST_CONFIG);
  const { today } = useViewerClock();
  const can = useCan();
  const types = useLeaveTypes();
  const cancel = useCancelLeave();
  const [openId, setOpenId] = useState<LeaveRequestId | null>(null);
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const requests = useMyLeaveRequests({
    ...query,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.leaveTypeId ? { leaveTypeId: filters.leaveTypeId as never } : {}),
  });
  const mayCancel = can('leave:cancel:self');

  const columns = useMemo<DataTableColumnDef<LeaveRequest>[]>(
    () => [
      textColumn({
        id: 'leaveType',
        header: 'Type',
        accessor: (r) => r.leaveType.name,
        enableHiding: false,
      }),
      textColumn({
        id: 'startDate',
        header: 'Dates',
        accessor: (r) => formatLeaveRange(r),
      }),
      textColumn({
        id: 'totalDays',
        header: 'Days',
        accessor: (r) => formatLeaveDays(r.totalDays),
        meta: { align: 'right' },
      }),
      badgeColumn<LeaveRequest, LeaveStatus>({
        id: 'status',
        header: 'Status',
        accessor: (r) => r.status,
        tone: LEAVE_STATUS_TONE,
        label: LEAVE_STATUS_LABEL,
        icon: LEAVE_STATUS_ICON,
      }),
      dateColumn({ id: 'submittedAt', header: 'Submitted', accessor: (r) => r.submittedAt }),
      createActionsColumn<LeaveRequest>(
        (r) => [
          {
            label: 'View details',
            icon: Eye,
            onSelect: (row) => {
              setOpenId(row.id);
            },
          },
          mayCancel &&
            canCancelOwn(r, today) && {
              label: 'Cancel request',
              icon: Ban,
              variant: 'destructive' as const,
              separatorBefore: true,
              onSelect: (row: LeaveRequest) => {
                setCancelling(row);
              },
            },
        ],
        { rowLabel: (r) => `${r.leaveType.name} ${formatLeaveRange(r)}` },
      ),
    ],
    [mayCancel, today],
  );

  return (
    <section aria-labelledby="my-requests-heading" className="space-y-3">
      <h2 id="my-requests-heading" className="text-foreground text-lg font-semibold">
        My requests
      </h2>
      <FilterBar activeCount={activeFilterCount} onClear={reset}>
        <FilterSelect
          label="Status"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(v) => {
            setFilter('status', v);
          }}
        />
        <FilterSelect
          label="Leave type"
          value={filters.leaveTypeId}
          options={(types.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
          onChange={(v) => {
            setFilter('leaveTypeId', v);
          }}
        />
      </FilterBar>
      <DataTable
        label="My leave requests"
        data={requests.data}
        columns={columns}
        query={query}
        onQueryChange={setQuery}
        getRowId={(r) => r.id}
        isLoading={requests.isLoading}
        isFetching={requests.isFetching}
        error={requests.error}
        onRetry={() => void requests.refetch()}
        onRowClick={(r) => {
          setOpenId(r.id);
        }}
        empty={
          activeFilterCount > 0 ? undefined : (
            <EmptyState
              icon={CalendarPlus}
              title="No leave requests yet"
              description="Requests you submit show up here with their approval status."
              action={onApply ? <Button onClick={onApply}>Apply for leave</Button> : undefined}
            />
          )
        }
      />
      <LeaveRequestSheet
        requestId={openId}
        onClose={() => {
          setOpenId(null);
        }}
        actions={(r) =>
          mayCancel && canCancelOwn(r, today) ? (
            <Button
              variant="outline"
              onClick={() => {
                setCancelling(r);
              }}
            >
              <Ban aria-hidden />
              Cancel request
            </Button>
          ) : null
        }
      />
      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => {
          if (!open) setCancelling(null);
        }}
        title="Cancel this leave request?"
        description={
          cancelling
            ? `${cancelling.leaveType.name}, ${formatLeaveRange(cancelling)}. ${
                cancelling.status === 'APPROVED'
                  ? 'The days go back to your balance.'
                  : 'The reserved days are released.'
              }`
            : undefined
        }
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        variant="destructive"
        reason={{ label: 'Reason', required: false }}
        onConfirm={async (reason) => {
          if (!cancelling) return;
          await cancel.mutateAsync({
            id: cancelling.id,
            input: { reason: reason === '' ? null : reason, version: cancelling.version },
          });
          toast.success('Leave request cancelled');
          setCancelling(null);
        }}
      />
    </section>
  );
}
