'use client';

import { useApprovalQueue, useLeaveTypes } from '@hrms/app-core';
import type { ApprovalSortField } from '@hrms/data-access';
import { APPROVER_TYPES } from '@hrms/domain';
import type { LeaveRequest, LeaveRequestId } from '@hrms/domain';
import { Inbox } from 'lucide-react';
import { useMemo, useState } from 'react';
import { APPROVER_TYPE_LABEL, formatLeaveDays, formatLeaveRange } from '@/features/leave';
import {
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  dateColumn,
  textColumn,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, textFilter, useListQueryState } from '@/shared/hooks';
import type { ListQueryConfig } from '@/shared/hooks';
import { ApprovalDetailSheet } from './ApprovalDetailSheet';

const SORT_FIELDS = [
  'submittedAt',
  'startDate',
  'totalDays',
  'employeeName',
] as const satisfies readonly ApprovalSortField[];

const LIST_CONFIG = {
  defaultSort: [{ field: 'submittedAt', direction: 'asc' }],
  sortFields: SORT_FIELDS,
  filters: { leaveTypeId: textFilter(), step: enumFilter(APPROVER_TYPES) },
} satisfies ListQueryConfig<ApprovalSortField>;

export function requestColumns(): DataTableColumnDef<LeaveRequest>[] {
  return [
    textColumn({
      id: 'employeeName',
      header: 'Employee',
      accessor: (r) => r.employee.fullName,
      enableHiding: false,
    }),
    textColumn({
      id: 'leaveType',
      header: 'Type',
      accessor: (r) => r.leaveType.name,
      enableSorting: false,
    }),
    textColumn({ id: 'startDate', header: 'Dates', accessor: (r) => formatLeaveRange(r) }),
    textColumn({
      id: 'totalDays',
      header: 'Days',
      accessor: (r) => formatLeaveDays(r.totalDays),
      meta: { align: 'right' },
    }),
    textColumn({
      id: 'step',
      header: 'Step',
      accessor: (r) => {
        const step = r.approvalSteps.find((s) => s.stepOrder === r.currentStep);
        return step ? APPROVER_TYPE_LABEL[step.approverType] : null;
      },
      enableSorting: false,
    }),
    dateColumn({ id: 'submittedAt', header: 'Submitted', accessor: (r) => r.submittedAt }),
  ];
}

/** Pending tab: requests whose current step the user decides. */
export function ApprovalQueue() {
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(LIST_CONFIG);
  const types = useLeaveTypes();
  const [openId, setOpenId] = useState<LeaveRequestId | null>(null);
  const queue = useApprovalQueue({
    ...query,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.leaveTypeId ? { leaveTypeId: filters.leaveTypeId as never } : {}),
    ...(filters.step ? { step: filters.step } : {}),
  });
  const columns = useMemo(() => requestColumns(), []);

  return (
    <div className="space-y-3">
      <FilterBar
        search={{
          value: filters.q,
          onChange: (v) => {
            setFilter('q', v);
          },
          placeholder: 'Search employee or reason',
        }}
        activeCount={activeFilterCount}
        onClear={reset}
      >
        <FilterSelect
          label="Leave type"
          value={filters.leaveTypeId}
          options={(types.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
          onChange={(v) => {
            setFilter('leaveTypeId', v);
          }}
        />
        <FilterSelect
          label="Step"
          value={filters.step}
          options={APPROVER_TYPES.map((t) => ({ value: t, label: APPROVER_TYPE_LABEL[t] }))}
          onChange={(v) => {
            setFilter('step', v);
          }}
        />
      </FilterBar>
      <DataTable
        label="Pending approvals"
        data={queue.data}
        columns={columns}
        query={query}
        onQueryChange={setQuery}
        getRowId={(r) => r.id}
        isLoading={queue.isLoading}
        isFetching={queue.isFetching}
        error={queue.error}
        onRetry={() => void queue.refetch()}
        onRowClick={(r) => {
          setOpenId(r.id);
        }}
        empty={
          activeFilterCount > 0 ? undefined : (
            <EmptyState
              icon={Inbox}
              title="You're all caught up"
              description="New leave requests that need your decision show up here."
            />
          )
        }
      />
      <ApprovalDetailSheet
        requestId={openId}
        onClose={() => {
          setOpenId(null);
        }}
      />
    </div>
  );
}
