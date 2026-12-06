import { LeaveStatus, evaluateDay, replayLedger } from '@hrms/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildAttendanceRecord,
  buildDataset,
  buildEmployee,
  buildLeaveRequest,
  resetFactorySequence,
} from '@hrms/mock-data/factories';
import { DEMO_PERSONAS, MANAGER_PERSONA } from '../index';

beforeEach(() => {
  resetFactorySequence();
});

describe('factories', () => {
  it('builds employees with unique ids and applies overrides', () => {
    const a = buildEmployee();
    const b = buildEmployee({ firstName: 'Robin', employmentStatus: 'ON_NOTICE' });
    expect(a.id).toBe('emp-test-0001');
    expect(b.id).not.toBe(a.id);
    expect(b.firstName).toBe('Robin');
    expect(b.employmentStatus).toBe('ON_NOTICE');
    expect(a.manager?.id).toBe(MANAGER_PERSONA.employeeId);
  });

  it('builds a pending leave request at the manager step', () => {
    const r = buildLeaveRequest();
    expect(r.status).toBe(LeaveStatus.PENDING);
    expect(
      r.approvalSteps.find((s) => s.stepOrder === r.currentStep)?.assignedApprover?.userId,
    ).toBe(MANAGER_PERSONA.userId);
    expect(buildLeaveRequest({ status: 'APPROVED', currentStep: null }).status).toBe('APPROVED');
  });

  it('builds an attendance record whose evaluation matches the domain rule', () => {
    const r = buildAttendanceRecord();
    const evaluation = evaluateDay(r, r.schedule, r.zoneId, {
      now: '2026-12-05T00:00:00.000Z',
      weekendDays: [6, 7],
    });
    expect(evaluation).toEqual({
      workedMinutes: r.workedMinutes,
      lateMinutes: r.lateMinutes,
      earlyDepartureMinutes: r.earlyDepartureMinutes,
      missingCheckout: r.missingCheckout,
      status: r.status,
    });
  });

  it('builds a small, consistent dataset quickly', () => {
    const start = performance.now();
    const ds = buildDataset();
    expect(performance.now() - start).toBeLessThan(1500);
    expect(ds.employees).toHaveLength(7);
    for (const p of DEMO_PERSONAS) expect(ds.users.some((u) => u.id === p.userId)).toBe(true);
    expect(ds.leaveRequests.length).toBeGreaterThan(5);
    expect(ds.attendance.length).toBeGreaterThan(100);
    for (const b of ds.leaveBalances) {
      const replayed = replayLedger(ds.leaveLedger.filter((t) => t.leaveBalanceId === b.id));
      expect(replayed.used).toBe(b.used);
      expect(replayed.pending).toBe(b.pending);
      expect(replayed.entitled).toBe(b.entitled);
    }
    expect(buildDataset({ overrides: { holidays: [] } }).holidays).toEqual([]);
    expect(buildDataset()).toEqual(buildDataset());
  });
});
