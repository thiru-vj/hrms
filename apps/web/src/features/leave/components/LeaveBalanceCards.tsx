'use client';

import { useEmployeeLeaveBalances, useMyLeaveBalances } from '@hrms/app-core';
import type { AppError } from '@hrms/data-access';
import type { EmployeeId, LeaveBalance } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, Progress, Skeleton } from '@hrms/ui-web';
import { CalendarOff } from 'lucide-react';
import { EmptyState, QueryBoundary } from '@/shared/components';
import { formatLeaveDays } from '../leave-format';

function BalanceCard({ balance }: { balance: LeaveBalance }) {
  const total = balance.entitled + balance.carriedForward + balance.adjusted;
  const spent = balance.used + balance.pending;
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-sm font-medium">{balance.leaveType.name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {balance.requiresBalance ? (
          <>
            <p className="text-foreground text-2xl font-semibold tabular-nums">
              {balance.available}
              <span className="text-muted-foreground text-sm font-normal">
                {' '}
                of {total} available
              </span>
            </p>
            <Progress
              value={spent}
              max={total > 0 ? total : 1}
              tone={balance.available <= 0 ? 'danger' : 'primary'}
              aria-label={`${balance.leaveType.name}: ${String(spent)} of ${String(total)} days used or pending`}
            />
          </>
        ) : (
          <p className="text-foreground text-2xl font-semibold tabular-nums">
            {balance.used}
            <span className="text-muted-foreground text-sm font-normal"> days taken</span>
          </p>
        )}
        <dl className="text-muted-foreground flex gap-4 text-xs">
          <div>
            <dt className="inline">Used: </dt>
            <dd className="inline tabular-nums">{formatLeaveDays(balance.used)}</dd>
          </div>
          <div>
            <dt className="inline">Pending: </dt>
            <dd className="inline tabular-nums">{formatLeaveDays(balance.pending)}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

export interface LeaveBalanceCardsProps {
  /** Show this employee's balances (manager: team; admin: anyone). Default: the signed-in user. */
  employeeId?: EmployeeId;
}

/** Balances for the current leave year (LeaveBalanceCards, doc 08): mine or an employee's. */
export function LeaveBalanceCards({ employeeId }: LeaveBalanceCardsProps = {}) {
  return employeeId ? <EmployeeBalances employeeId={employeeId} /> : <MyBalances />;
}

function MyBalances() {
  return <BalanceSection query={useMyLeaveBalances()} />;
}

function EmployeeBalances({ employeeId }: { employeeId: EmployeeId }) {
  return <BalanceSection query={useEmployeeLeaveBalances(employeeId)} />;
}

function BalanceSection({ query }: { query: UseQueryResult<LeaveBalance[], AppError> }) {
  return (
    <section aria-labelledby="leave-balances-heading" className="space-y-3">
      <h2 id="leave-balances-heading" className="text-foreground text-lg font-semibold">
        Balances
      </h2>
      <QueryBoundary
        query={query}
        isEmpty={(balances) => balances.length === 0}
        loading={
          <div role="status" aria-busy="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <span className="sr-only">Loading balances</span>
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        }
        empty={
          <EmptyState
            icon={CalendarOff}
            title="No leave balances yet"
            description="Balances appear once a leave policy applies."
            bordered
          />
        }
      >
        {(balances) => (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {balances.map((b) => (
              <BalanceCard key={b.id} balance={b} />
            ))}
          </div>
        )}
      </QueryBoundary>
    </section>
  );
}
