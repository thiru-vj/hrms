'use client';

import { useApprovalHistory, useCurrentUser } from '@hrms/app-core';
import type { ApprovalSortField } from '@hrms/data-access';
import type { LeaveRequest, LeaveRequestId } from '@hrms/domain';
import { StatusBadge } from '@hrms/ui-web';
import { CircleCheck, CircleX, History } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LeaveRequestSheet } from '@/features/leave';
import {
  DataTable,
  EmptyState,
  FilterBar,
  FilterSelect,
  type DataTableColumnDef,
} from '@/shared/components';
import { enumFilter, useListQueryState } from '@/shared/hooks';
import type { ListQueryConfig } from '@/shared/hooks';
import { requestColumns } from './ApprovalQueue';

const DECISIONS = ['APPROVED', 'REJECTED'] as const;

const LIST_CONFIG = {
  defaultSort: [{ field: 'submittedAt', direction: 'desc' }],
  sortFields: ['submittedAt', 'startDate', 'totalDays', 'employeeName'],
  filters: { decision: enumFilter(DECISIONS) },
} satisfies ListQueryConfig<ApprovalSortField>;

/** History tab: requests the user approved or rejected a step of. */
export function ApprovalHistory() {
  const { query, filters, activeFilterCount, setQuery, setFilter, reset } =
    useListQueryState(LIST_CONFIG);
  const userId = useCurrentUser()?.id;
  const [openId, setOpenId] = useState<LeaveRequestId | null>(null);
  const history = useApprovalHistory({
    ...query,
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.decision ? { decision: filters.decision } : {}),
  });

  const columns = useMemo<DataTableColumnDef<LeaveRequest>[]>(
    () => [
      ...requestColumns().filter((c) => c.id !== 'step'),
      {
        id: 'decision',
        header: 'My decision',
        enableSorting: false,
        cell: ({ row }) => {
          const mine = row.original.approvalSteps.find((s) => s.actedBy?.userId === userId);
          if (!mine) return null;
          const approved = mine.status === 'APPROVED';
          return (
            <StatusBadge
              tone={approved ? 'success' : 'danger'}
              label={approved ? 'Approved' : 'Rejected'}
              icon={approved ? CircleCheck : CircleX}
            />
          );
        },
      },
    ],
    [userId],
  );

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
          label="Decision"
          value={filters.decision}
          options={[
            { value: 'APPROVED', label: 'Approved' },
            { value: 'REJECTED', label: 'Rejected' },
          ]}
          onChange={(v) => {
            setFilter('decision', v);
          }}
        />
      </FilterBar>
      <DataTable
        label="Approval history"
        data={history.data}
        columns={columns}
        query={query}
        onQueryChange={setQuery}
        getRowId={(r) => r.id}
        isLoading={history.isLoading}
        isFetching={history.isFetching}
        error={history.error}
        onRetry={() => void history.refetch()}
        onRowClick={(r) => {
          setOpenId(r.id);
        }}
        empty={
          activeFilterCount > 0 ? undefined : (
            <EmptyState
              icon={History}
              title="No decisions yet"
              description="Requests you approve or reject are listed here."
            />
          )
        }
      />
      <LeaveRequestSheet
        requestId={openId}
        onClose={() => {
          setOpenId(null);
        }}
      />
    </div>
  );
}
