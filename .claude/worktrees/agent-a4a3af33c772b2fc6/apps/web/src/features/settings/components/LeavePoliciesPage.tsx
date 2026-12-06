'use client';

import { useAllLeaveTypes, useCurrentUser, useLeavePolicies } from '@hrms/app-core';
import type { IsoDate, LeavePolicy } from '@hrms/domain';
import { formatDate, toIsoDate } from '@hrms/shared-utils';
import {
  Badge,
  Button,
  IconButton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@hrms/ui-web';
import { Pencil, Plus, ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState, LoadingState, PageHeader, QueryBoundary } from '@/shared/components';
import { ACCRUAL_LABEL } from '../lib/options';
import { LeavePolicyFormDrawer } from './LeavePolicyFormDrawer';

const days = (n: number) => `${String(n)} ${n === 1 ? 'day' : 'days'}`;

/** Ids of the policy in force today for each type (latest `effectiveFrom` ≤ today). */
function inForceIds(policies: readonly LeavePolicy[], today: IsoDate): Set<string> {
  const best = new Map<string, LeavePolicy>();
  for (const p of policies) {
    if (p.effectiveFrom > today) continue;
    const current = best.get(p.leaveType.id);
    if (!current || p.effectiveFrom > current.effectiveFrom) best.set(p.leaveType.id, p);
  }
  return new Set([...best.values()].map((p) => p.id));
}

function PolicyTable({
  policies,
  today,
  onEdit,
}: {
  policies: readonly LeavePolicy[];
  today: IsoDate;
  onEdit: (policy: LeavePolicy) => void;
}) {
  const inForce = inForceIds(policies, today);
  const sorted = [...policies].sort(
    (a, b) =>
      a.leaveType.name.localeCompare(b.leaveType.name) ||
      b.effectiveFrom.localeCompare(a.effectiveFrom),
  );
  return (
    <div className="border-border bg-surface overflow-x-auto rounded-lg border">
      <Table>
        <TableCaption className="sr-only">Leave policies</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Leave type</TableHead>
            <TableHead>Effective from</TableHead>
            <TableHead className="text-right">Per year</TableHead>
            <TableHead>Accrual</TableHead>
            <TableHead className="text-right">Carry forward</TableHead>
            <TableHead className="text-right">Longest</TableHead>
            <TableHead className="text-right">Notice</TableHead>
            <TableHead>Rules</TableHead>
            <TableHead className="w-16 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="font-medium">{p.leaveType.name}</TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                <span className="flex flex-wrap items-center gap-2">
                  {formatDate(p.effectiveFrom, { style: 'medium' })}
                  {inForce.has(p.id) ? (
                    <Badge tone="success">In force</Badge>
                  ) : p.effectiveFrom > today ? (
                    <Badge tone="warning">Upcoming</Badge>
                  ) : (
                    <Badge tone="muted">Superseded</Badge>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{days(p.annualEntitlement)}</TableCell>
              <TableCell>{ACCRUAL_LABEL[p.accrualMethod]}</TableCell>
              <TableCell className="text-right tabular-nums">{days(p.carryForwardMax)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {p.maxConsecutiveDays === null ? 'No limit' : days(p.maxConsecutiveDays)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{days(p.minNoticeDays)}</TableCell>
              <TableCell>
                <span className="flex flex-wrap gap-1">
                  {p.allowNegativeBalance ? <Badge tone="warning">Negative allowed</Badge> : null}
                  {p.countHolidaysAndWeekends ? (
                    <Badge tone="neutral">Counts weekends</Badge>
                  ) : null}
                </span>
              </TableCell>
              <TableCell className="text-right">
                <IconButton
                  size="sm"
                  aria-label={`Edit ${p.leaveType.name} policy from ${p.effectiveFrom}`}
                  onClick={() => {
                    onEdit(p);
                  }}
                >
                  <Pencil aria-hidden />
                </IconButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** `/settings/leave-policies` (admin): entitlement and rules per leave type, dated. */
export function LeavePoliciesPage() {
  const user = useCurrentUser();
  const today = useMemo(() => toIsoDate(new Date(), user?.timeZone ?? 'UTC'), [user?.timeZone]);
  const policies = useLeavePolicies();
  const types = useAllLeaveTypes();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeavePolicy | null>(null);
  const typesWithoutPolicy = (types.data ?? []).filter(
    (t) => t.status === 'ACTIVE' && !(policies.data ?? []).some((p) => p.leaveType.id === t.id),
  );

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave policies"
        description="Entitlement, carry-forward, notice and limits per leave type. Add a dated policy to change the rules from a given day."
        actions={
          <Button onClick={openCreate} disabled={!types.data}>
            <Plus aria-hidden />
            New policy
          </Button>
        }
      />
      {typesWithoutPolicy.length > 0 ? (
        <p role="status" className="text-tertiary-strong text-sm">
          No policy yet for {typesWithoutPolicy.map((t) => t.name).join(', ')}: new balances start
          at 0 days and no limits apply.
        </p>
      ) : null}
      <QueryBoundary
        query={policies}
        loading={<LoadingState label="Loading leave policies" lines={4} />}
        isEmpty={(rows) => rows.length === 0}
        empty={
          <EmptyState
            icon={ScrollText}
            title="No leave policies yet"
            description="Give each leave type a policy so employees can apply for it."
            action={
              <Button onClick={openCreate} disabled={!types.data}>
                New policy
              </Button>
            }
            bordered
          />
        }
      >
        {(rows) => (
          <PolicyTable
            policies={rows}
            today={today}
            onEdit={(policy) => {
              setEditing(policy);
              setFormOpen(true);
            }}
          />
        )}
      </QueryBoundary>
      <LeavePolicyFormDrawer
        open={formOpen}
        onOpenChange={setFormOpen}
        policy={editing}
        leaveTypes={types.data ?? []}
        today={today}
      />
    </div>
  );
}
