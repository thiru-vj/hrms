import { describe, expect, it } from 'vitest';
import type { Role } from '../../enums/people';
import type { EmployeeId, UserId } from '../../ids';
import {
  DEFAULT_APPROVAL_POLICY,
  approvalRight,
  approveStep,
  cancel,
  currentPendingStep,
  reject,
  submit,
} from './workflow';
import type { LeaveWorkflow, WorkflowActor, WorkflowManager } from './workflow';

const u = (id: string): UserId => id as UserId;
const e = (id: string): EmployeeId => id as EmployeeId;
const actor = (id: string, ...roles: Role[]): WorkflowActor => ({
  userId: u(id),
  roles: roles.length ? roles : ['STAFF'],
});

const staff = actor('u-staff');
const manager = actor('u-mgr', 'MANAGER');
const otherManager = actor('u-mgr2', 'MANAGER');
const admin = actor('u-admin', 'ADMIN');
const admin2 = actor('u-admin2', 'ADMIN');
const applicant = { userId: u('u-staff'), employeeId: e('e-staff') };
const activeManager: WorkflowManager = { employeeId: e('e-mgr'), userId: u('u-mgr'), active: true };
const AT = '2026-12-05T10:00:00.000Z';

const fresh = (mgr: WorkflowManager | null = activeManager): LeaveWorkflow =>
  submit(DEFAULT_APPROVAL_POLICY, applicant, mgr);

describe('submit', () => {
  it('assigns step 1 to the manager and step 2 to the admin pool', () => {
    const wf = fresh();
    expect(wf.status).toBe('PENDING');
    expect(wf.currentStep).toBe(1);
    expect(wf.steps.map((s) => [s.approverType, s.status, s.assignedApproverId])).toEqual([
      ['REPORTING_MANAGER', 'PENDING', 'u-mgr'],
      ['ORG_ADMIN', 'WAITING', null],
    ]);
    expect(currentPendingStep(wf)?.stepOrder).toBe(1);
  });

  it.each([
    ['no manager', null],
    ['inactive manager', { ...activeManager, active: false }],
    ['manager without a login', { ...activeManager, userId: null }],
    ['manager is the applicant', { ...activeManager, userId: u('u-staff') }],
  ])('skips the manager step: %s', (_name, mgr) => {
    const wf = fresh(mgr);
    expect(wf.steps.map((s) => s.status)).toEqual(['SKIPPED', 'PENDING']);
    expect(wf.currentStep).toBe(2);
  });

  it('never auto-approves: appends an admin step when every policy step is skipped', () => {
    const wf = submit({ steps: ['REPORTING_MANAGER'] }, applicant, null);
    expect(wf.steps.map((s) => [s.approverType, s.status])).toEqual([
      ['REPORTING_MANAGER', 'SKIPPED'],
      ['ORG_ADMIN', 'PENDING'],
    ]);
    expect(submit({ steps: [] }, applicant, null).steps).toHaveLength(1);
  });
});

describe('approveStep', () => {
  it('manager then admin → APPROVED with DEDUCT', () => {
    const step1 = approveStep(fresh(), manager, { comment: ' ok ', at: AT });
    expect(step1.event).toBe('STEP_APPROVED');
    expect(step1.balanceAction).toBe('NONE');
    expect(step1.workflow.currentStep).toBe(2);
    expect(step1.workflow.steps[0]).toMatchObject({
      status: 'APPROVED',
      actedBy: 'u-mgr',
      actedAt: AT,
      comment: 'ok',
      override: false,
    });
    expect(step1.workflow.steps[1]?.status).toBe('PENDING');

    const step2 = approveStep(step1.workflow, admin, { comment: null, at: AT });
    expect(step2.event).toBe('APPROVED');
    expect(step2.balanceAction).toBe('DEDUCT');
    expect(step2.workflow.status).toBe('APPROVED');
    expect(step2.workflow.currentStep).toBeNull();
    expect(currentPendingStep(step2.workflow)).toBeNull();
  });

  it('admin may act on the manager step as an override', () => {
    const t = approveStep(fresh(), admin, { comment: null, at: AT });
    expect(t.override).toBe(true);
    expect(t.workflow.steps[0]?.override).toBe(true);
    // A different admin completes the admin step.
    expect(approveStep(t.workflow, admin2, { comment: null, at: AT }).event).toBe('APPROVED');
  });

  it('single admin step when the manager was skipped', () => {
    const t = approveStep(fresh(null), admin, { comment: '', at: AT });
    expect(t.event).toBe('APPROVED');
    expect(t.workflow.steps[1]?.comment).toBeNull();
  });

  it('preserves extra fields on the workflow and its steps', () => {
    const base = fresh();
    const withIds = {
      ...base,
      id: 'lr-1',
      steps: base.steps.map((s) => ({ ...s, id: `st-${s.stepOrder}` })),
    };
    const t = approveStep(withIds, manager, { comment: null, at: AT });
    expect(t.workflow.id).toBe('lr-1');
    expect(t.workflow.steps.map((s) => s.id)).toEqual(['st-1', 'st-2']);
  });

  it.each([
    ['self-approval by the applicant', () => fresh(), staff, 'SELF_APPROVAL_NOT_ALLOWED'],
    [
      'an admin approving their own request',
      () =>
        submit(DEFAULT_APPROVAL_POLICY, { userId: u('u-admin'), employeeId: e('e-admin') }, null),
      admin,
      'SELF_APPROVAL_NOT_ALLOWED',
    ],
    ['another manager', () => fresh(), otherManager, 'NOT_AN_APPROVER'],
    ['a manager on the admin step', () => fresh(null), manager, 'NOT_AN_APPROVER'],
    [
      'double approve by the manager',
      () => approveStep(fresh(), manager, { comment: null, at: AT }).workflow,
      manager,
      'INVALID_STATE_TRANSITION',
    ],
    [
      'double approve by the same admin',
      () => approveStep(fresh(), admin, { comment: null, at: AT }).workflow,
      admin,
      'INVALID_STATE_TRANSITION',
    ],
    [
      'approving an approved request',
      () => approveStep(fresh(null), admin, { comment: null, at: AT }).workflow,
      admin2,
      'INVALID_STATE_TRANSITION',
    ],
    [
      'approving a rejected request',
      () => reject(fresh(), manager, { comment: 'no', at: AT }).workflow,
      admin,
      'INVALID_STATE_TRANSITION',
    ],
  ] as const)('rejects %s', (_name, make, who, code) => {
    const wf = make();
    expect(() => approveStep(wf, who, { comment: null, at: AT })).toThrow(
      expect.objectContaining({ code }),
    );
    expect(approvalRight(wf, who)).toMatchObject({ allowed: false, code });
  });
});

describe('reject', () => {
  it('rejects at step 1, cancels later steps and releases the balance', () => {
    const t = reject(fresh(), manager, { comment: 'Team offsite', at: AT });
    expect(t.event).toBe('REJECTED');
    expect(t.balanceAction).toBe('RELEASE');
    expect(t.workflow.status).toBe('REJECTED');
    expect(t.workflow.steps.map((s) => s.status)).toEqual(['REJECTED', 'CANCELLED']);
    expect(t.workflow.steps[0]?.comment).toBe('Team offsite');
  });

  it('requires a comment', () => {
    expect(() => reject(fresh(), manager, { comment: '  ', at: AT })).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'comment' }),
    );
    expect(() => reject(fresh(), manager, { comment: null, at: AT })).toThrow(
      expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    );
  });

  it('forbids self-rejection and rejecting twice', () => {
    expect(() => reject(fresh(), staff, { comment: 'x', at: AT })).toThrow(
      expect.objectContaining({ code: 'SELF_APPROVAL_NOT_ALLOWED' }),
    );
    const rejected = reject(fresh(null), admin, { comment: 'x', at: AT }).workflow;
    expect(() => reject(rejected, admin2, { comment: 'x', at: AT })).toThrow(
      expect.objectContaining({ code: 'INVALID_STATE_TRANSITION' }),
    );
  });
});

describe('cancel', () => {
  const before = { at: AT, today: '2026-12-05', startDate: '2026-12-10' };
  const started = { at: AT, today: '2026-12-10', startDate: '2026-12-10' };
  const approved = (): LeaveWorkflow =>
    approveStep(fresh(null), admin, { comment: null, at: AT }).workflow;

  it('applicant cancels a pending request → RELEASE', () => {
    const t = cancel(fresh(), staff, before);
    expect(t.workflow.status).toBe('CANCELLED');
    expect(t.workflow.steps.map((s) => s.status)).toEqual(['CANCELLED', 'CANCELLED']);
    expect(t.balanceAction).toBe('RELEASE');
    expect(t.override).toBe(false);
  });

  it('applicant cancels an approved request before it starts → RESTORE', () => {
    const t = cancel(approved(), staff, before);
    expect(t.balanceAction).toBe('RESTORE');
    expect(t.workflow.steps.map((s) => s.status)).toEqual(['SKIPPED', 'APPROVED']);
    expect(t.override).toBe(false);
  });

  it('applicant cannot cancel an approved leave that has started', () => {
    expect(() => cancel(approved(), staff, started)).toThrow(
      expect.objectContaining({ code: 'INVALID_STATE_TRANSITION' }),
    );
  });

  it('admin may cancel a started leave as an override', () => {
    const t = cancel(approved(), admin2, started);
    expect(t.balanceAction).toBe('RESTORE');
    expect(t.override).toBe(true);
  });

  it('admin cancelling someone else’s pending request is an override', () => {
    expect(cancel(fresh(), admin, before).override).toBe(true);
  });

  it('others cannot cancel', () => {
    expect(() => cancel(fresh(), manager, before)).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
  });

  it.each([
    ['cancelled', () => cancel(fresh(), staff, before).workflow],
    ['rejected', () => reject(fresh(), manager, { comment: 'no', at: AT }).workflow],
  ])('a %s request cannot be cancelled again', (_name, make) => {
    expect(() => cancel(make(), staff, before)).toThrow(
      expect.objectContaining({ code: 'INVALID_STATE_TRANSITION' }),
    );
  });
});
