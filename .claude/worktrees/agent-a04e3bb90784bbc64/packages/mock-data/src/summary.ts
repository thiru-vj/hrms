import { ApproverType, LeaveStatus, Role } from '@hrms/domain';
import type { DemoDataset, DemoCollection } from './dataset';
import { DEMO_COLLECTIONS } from './dataset';

export interface DemoDatasetSummary {
  /** Length of every array collection. */
  counts: Record<DemoCollection, number>;
  employeesByStatus: Record<string, number>;
  leaveRequestsByStatus: Record<string, number>;
  attendanceByStatus: Record<string, number>;
  correctionsByStatus: Record<string, number>;
  pendingAtManagerStep: number;
  pendingAtAdminStep: number;
  admins: number;
}

function tally<T>(items: readonly T[], key: (item: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of items) {
    const k = key(item);
    out[k] = (out[k] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Counts per collection and status: handy for snapshots, logs and the dev console. */
export function summarizeDataset(dataset: DemoDataset): DemoDatasetSummary {
  const counts = Object.fromEntries(DEMO_COLLECTIONS.map((c) => [c, dataset[c].length])) as Record<
    DemoCollection,
    number
  >;
  const pendingStep = (type: ApproverType) =>
    dataset.leaveRequests.filter(
      (r) =>
        r.status === LeaveStatus.PENDING &&
        r.approvalSteps.find((s) => s.stepOrder === r.currentStep)?.approverType === type,
    ).length;
  return {
    counts,
    employeesByStatus: tally(dataset.employees, (e) => e.employmentStatus),
    leaveRequestsByStatus: tally(dataset.leaveRequests, (r) => r.status),
    attendanceByStatus: tally(dataset.attendance, (a) => a.status),
    correctionsByStatus: tally(dataset.corrections, (c) => c.status),
    pendingAtManagerStep: pendingStep(ApproverType.REPORTING_MANAGER),
    pendingAtAdminStep: pendingStep(ApproverType.ORG_ADMIN),
    admins: dataset.users.filter((u) => u.roles.includes(Role.ADMIN) && u.status === 'ACTIVE')
      .length,
  };
}
