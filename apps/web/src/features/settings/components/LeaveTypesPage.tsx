'use client';

import { useActivateLeaveType, useAllLeaveTypes, useDeactivateLeaveType } from '@hrms/app-core';
import type { LeaveType } from '@hrms/domain';
import {
  Badge,
  Button,
  IconButton,
  StatusBadge,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@hrms/ui-web';
import { Ban, CircleCheck, Pencil, Plus, Tags } from 'lucide-react';
import { useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  QueryBoundary,
} from '@/shared/components';
import { LeaveTypeFormDrawer } from './LeaveTypeFormDrawer';

function Flags({ type }: { type: LeaveType }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge tone={type.isPaid ? 'success' : 'neutral'}>{type.isPaid ? 'Paid' : 'Unpaid'}</Badge>
      {type.requiresBalance ? <Badge tone="primary">Balance</Badge> : null}
      {type.allowHalfDay ? <Badge tone="neutral">Half days</Badge> : null}
    </span>
  );
}

function LeaveTypeTable({
  types,
  onEdit,
  onToggle,
}: {
  types: readonly LeaveType[];
  onEdit: (type: LeaveType) => void;
  onToggle: (type: LeaveType) => void;
}) {
  return (
    <div className="border-border bg-surface overflow-x-auto rounded-lg border">
      <Table>
        <TableCaption className="sr-only">Leave types</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Rules</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-24 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {types.map((t) => {
            const active = t.status === 'ACTIVE';
            return (
              <TableRow key={t.id}>
                <TableCell className="font-mono text-xs">{t.code}</TableCell>
                <TableCell>
                  <p className="text-foreground font-medium">{t.name}</p>
                  {t.description ? (
                    <p className="text-muted-foreground text-xs">{t.description}</p>
                  ) : null}
                </TableCell>
                <TableCell>
                  <Flags type={t} />
                </TableCell>
                <TableCell>
                  <StatusBadge
                    tone={active ? 'success' : 'muted'}
                    label={active ? 'Active' : 'Inactive'}
                  />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <IconButton
                    size="sm"
                    aria-label={`Edit ${t.name}`}
                    onClick={() => {
                      onEdit(t);
                    }}
                  >
                    <Pencil aria-hidden />
                  </IconButton>
                  <IconButton
                    size="sm"
                    aria-label={`${active ? 'Deactivate' : 'Activate'} ${t.name}`}
                    onClick={() => {
                      onToggle(t);
                    }}
                  >
                    {active ? <Ban aria-hidden /> : <CircleCheck aria-hidden />}
                  </IconButton>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/** `/settings/leave-types` (admin): the leave types offered to employees. */
export function LeaveTypesPage() {
  const types = useAllLeaveTypes();
  const deactivate = useDeactivateLeaveType();
  const activate = useActivateLeaveType();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveType | null>(null);
  const [toggleTarget, setToggleTarget] = useState<LeaveType | null>(null);
  const [shownTarget, setShownTarget] = useState<LeaveType | null>(null);
  if (toggleTarget !== null && toggleTarget !== shownTarget) setShownTarget(toggleTarget);
  const deactivating = shownTarget?.status === 'ACTIVE';

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave types"
        description="The kinds of leave employees can apply for. Inactive types stay on past requests."
        actions={
          <Button onClick={openCreate}>
            <Plus aria-hidden />
            New leave type
          </Button>
        }
      />
      <QueryBoundary
        query={types}
        loading={<LoadingState label="Loading leave types" lines={4} />}
        isEmpty={(rows) => rows.length === 0}
        empty={
          <EmptyState
            icon={Tags}
            title="No leave types yet"
            description="Create a leave type, then give it a policy."
            action={<Button onClick={openCreate}>New leave type</Button>}
            bordered
          />
        }
      >
        {(rows) => (
          <LeaveTypeTable
            types={[...rows].sort(
              (a, b) =>
                Number(b.status === 'ACTIVE') - Number(a.status === 'ACTIVE') ||
                a.name.localeCompare(b.name),
            )}
            onEdit={(type) => {
              setEditing(type);
              setFormOpen(true);
            }}
            onToggle={setToggleTarget}
          />
        )}
      </QueryBoundary>
      <LeaveTypeFormDrawer open={formOpen} onOpenChange={setFormOpen} leaveType={editing} />
      <ConfirmDialog
        open={toggleTarget !== null}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={`${deactivating ? 'Deactivate' : 'Activate'} ${shownTarget?.name ?? 'this leave type'}?`}
        description={
          deactivating
            ? 'Employees can no longer apply for it. Existing requests and balances are kept.'
            : 'Employees can apply for it again.'
        }
        confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
        variant={deactivating ? 'destructive' : 'default'}
        onConfirm={async () => {
          if (!shownTarget) return;
          const vars = { id: shownTarget.id, input: { version: shownTarget.version } };
          const saved = deactivating
            ? await deactivate.mutateAsync(vars)
            : await activate.mutateAsync(vars);
          toast.success(
            `${saved.name} is now ${saved.status === 'ACTIVE' ? 'active' : 'inactive'}`,
          );
        }}
      />
    </div>
  );
}
