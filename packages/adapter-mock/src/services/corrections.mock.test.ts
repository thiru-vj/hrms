import { isAppError } from '@hrms/data-access';
import type { AppError } from '@hrms/data-access';
import { asCorrectionRequestId } from '@hrms/domain';
import type { PersonaKey } from '@hrms/domain';
import { describe, expect, it } from 'vitest';
import { FIXTURE_IDS, createAttendanceFixture, createTestMockAdapter } from '../testing';

const { staff } = FIXTURE_IDS.employees;
const RILEY_REQUEST = asCorrectionRequestId('cr-001');
const SAM_REQUEST = asCorrectionRequestId('cr-002');

async function setup(persona: PersonaKey) {
  const adapter = await createTestMockAdapter({ seed: () => createAttendanceFixture() });
  await adapter.services.auth.loginAsPersona(persona);
  return adapter;
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error;
    throw error;
  }
  throw new Error('expected a rejection');
}

describe('corrections.create', () => {
  it('staff requests a fix for a past day; the manager is notified; audit written', async () => {
    const { services, db } = await setup('staff');
    const created = await services.corrections.create({
      workDate: '2026-12-02',
      checkInTime: null,
      checkOutTime: '18:45',
      reason: 'Forgot to check out.',
    });
    expect(created).toMatchObject({
      employee: { id: staff },
      status: 'PENDING',
      attendanceRecordId: 'att-jordan-lee-2026-12-02',
      originalCheckOut: null,
      requestedCheckIn: '2026-12-02T03:58:00.000Z', // kept from the record (09:28 IST)
      requestedCheckOut: '2026-12-02T13:15:00.000Z', // 18:45 IST
    });
    expect(db.get('notifications')).toEqual([
      expect.objectContaining({
        recipientUserId: 'usr-sam-patel',
        type: 'CORRECTION_SUBMITTED',
        link: { entityType: 'CORRECTION_REQUEST', entityId: created.id },
      }),
    ]);
    expect(db.get('auditLogs').at(-1)).toMatchObject({
      action: 'CORRECTION_REQUESTED',
      entityId: created.id,
    });
    const [day] = await services.attendance.myHistory({ from: '2026-12-02', to: '2026-12-02' });
    expect(day?.hasPendingCorrection).toBe(true);

    expect(
      await rejection(
        services.corrections.create({
          workDate: '2026-12-02',
          checkInTime: '09:00',
          checkOutTime: null,
          reason: 'again',
        }),
      ),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });

  it('validates the day, the times and the reason', async () => {
    const { services } = await setup('staff');
    const base = { checkInTime: '09:30', checkOutTime: '18:30', reason: 'x' };
    const cases: [object, string][] = [
      [{ ...base, workDate: '2026-12-07' }, 'workDate'],
      [{ ...base, workDate: '2026-12-09' }, 'workDate'],
      [{ ...base, workDate: '2026-12-04', checkInTime: null, checkOutTime: null }, 'checkInTime'],
      [{ ...base, workDate: '2026-12-04', checkInTime: '19:00' }, 'checkOutTime'],
      [{ ...base, workDate: '2026-12-04', reason: '  ' }, 'reason'],
      [{ ...base, workDate: '2026-12-04', checkInTime: '9am' }, 'checkInTime'],
    ];
    for (const [input, field] of cases) {
      const error = await rejection(
        services.corrections.create(input as Parameters<typeof services.corrections.create>[0]),
      );
      expect(error.kind, field).toBe('validation');
      expect(error.fieldErrors?.[0]?.field).toBe(field);
    }
  });
});

describe('corrections.list', () => {
  it('mine: own requests only; review: manager sees the team, not their own', async () => {
    const asManager = await setup('manager');
    const review = await asManager.services.corrections.list({ scope: 'review' });
    expect(review.items.map((c) => c.id)).toEqual([RILEY_REQUEST]);
    const mine = await asManager.services.corrections.list({ scope: 'mine' });
    expect(mine.items.map((c) => c.id)).toEqual([SAM_REQUEST]);
  });

  it('admin reviews everyone else; staff cannot open the review queue', async () => {
    const asAdmin = await setup('admin');
    const review = await asAdmin.services.corrections.list({
      scope: 'review',
      status: 'PENDING',
    });
    expect(review.items.map((c) => c.id).sort()).toEqual([RILEY_REQUEST, SAM_REQUEST]);

    const asStaff = await setup('staff');
    expect(await rejection(asStaff.services.corrections.list({ scope: 'review' }))).toMatchObject({
      kind: 'forbidden',
    });
    expect(await rejection(asStaff.services.corrections.get(RILEY_REQUEST))).toMatchObject({
      kind: 'not_found',
    });
  });
});

describe('corrections.approve / reject', () => {
  it('approval rewrites the record, recomputes the flags, audits and notifies', async () => {
    const { services, db } = await setup('manager');
    const before = db.findById('attendance', 'att-riley-chen-2026-12-02');
    expect(before).toMatchObject({ missingCheckout: true, workedMinutes: 0 });

    const approved = await services.corrections.approve(RILEY_REQUEST, {
      comment: 'OK',
      version: 1,
    });
    expect(approved).toMatchObject({
      status: 'APPROVED',
      reviewer: { name: 'Sam Patel' },
      reviewComment: 'OK',
      version: 2,
    });
    const after = db.findById('attendance', 'att-riley-chen-2026-12-02');
    expect(after).toMatchObject({
      source: 'CORRECTION',
      checkOutAt: '2026-12-02T13:10:00.000Z',
      missingCheckout: false,
      workedMinutes: 549, // 09:31 → 18:40
      earlyDepartureMinutes: 0,
      status: 'PRESENT',
      version: 2,
    });
    const audits = db.get('auditLogs').filter((a) => a.action === 'CORRECTION_APPROVED');
    expect(audits.map((a) => a.entityType).sort()).toEqual([
      'ATTENDANCE_RECORD',
      'CORRECTION_REQUEST',
    ]);
    expect(audits[0]?.correlationId).toBe(audits[1]?.correlationId);
    expect(db.get('notifications')).toContainEqual(
      expect.objectContaining({ recipientUserId: 'usr-riley-chen', type: 'CORRECTION_APPROVED' }),
    );

    // Acting twice is an invalid transition.
    expect(
      await rejection(services.corrections.reject(RILEY_REQUEST, { comment: 'no', version: 2 })),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });

  it('admin approval clears the late flag on Sam’s day', async () => {
    const { services, db } = await setup('admin');
    expect(db.findById('attendance', 'att-sam-patel-2026-12-03')?.lateMinutes).toBe(35);
    await services.corrections.approve(SAM_REQUEST, { comment: null, version: 1 });
    expect(db.findById('attendance', 'att-sam-patel-2026-12-03')).toMatchObject({
      lateMinutes: 0,
      source: 'CORRECTION',
    });
  });

  it('reject needs a comment, keeps the record, and notifies the requester', async () => {
    const { services, db } = await setup('manager');
    expect(
      await rejection(services.corrections.reject(RILEY_REQUEST, { comment: ' ', version: 1 })),
    ).toMatchObject({ kind: 'validation' });
    const rejected = await services.corrections.reject(RILEY_REQUEST, {
      comment: 'Please attach proof.',
      version: 1,
    });
    expect(rejected).toMatchObject({ status: 'REJECTED', reviewComment: 'Please attach proof.' });
    expect(db.findById('attendance', 'att-riley-chen-2026-12-02')?.source).toBe('WEB');
    expect(db.get('auditLogs').at(-1)).toMatchObject({ action: 'CORRECTION_REJECTED' });
    expect(db.get('notifications').at(-1)).toMatchObject({
      recipientUserId: 'usr-riley-chen',
      type: 'CORRECTION_REJECTED',
    });
  });

  it('no self-approval; out-of-scope → not_found; staff → forbidden; stale version → conflict', async () => {
    const asManager = await setup('manager');
    expect(
      await rejection(
        asManager.services.corrections.approve(SAM_REQUEST, { comment: null, version: 1 }),
      ),
    ).toMatchObject({ kind: 'forbidden', code: 'SELF_APPROVAL_NOT_ALLOWED' });
    expect(
      await rejection(
        asManager.services.corrections.approve(RILEY_REQUEST, { comment: null, version: 9 }),
      ),
    ).toMatchObject({ kind: 'conflict', code: 'VERSION_CONFLICT' });
    // The failed approval rolled back the record change.
    expect(asManager.db.findById('attendance', 'att-riley-chen-2026-12-02')?.source).toBe('WEB');

    const asStaff = await setup('staff');
    const own = await asStaff.services.corrections.create({
      workDate: '2026-12-03',
      checkInTime: '09:30',
      checkOutTime: null,
      reason: 'Traffic.',
    });
    expect(
      await rejection(asStaff.services.corrections.approve(own.id, { comment: null, version: 1 })),
    ).toMatchObject({ kind: 'forbidden' });
  });

  it('the requester can cancel a pending request; others cannot see it', async () => {
    const asStaff = await setup('staff');
    const own = await asStaff.services.corrections.create({
      workDate: '2026-12-03',
      checkInTime: '09:30',
      checkOutTime: null,
      reason: 'Traffic.',
    });
    const cancelled = await asStaff.services.corrections.cancel(own.id, { version: 1 });
    expect(cancelled.status).toBe('CANCELLED');
    expect(asStaff.db.get('auditLogs').at(-1)).toMatchObject({ action: 'CORRECTION_CANCELLED' });
    expect(
      await rejection(asStaff.services.corrections.cancel(RILEY_REQUEST, { version: 1 })),
    ).toMatchObject({ kind: 'not_found' });
  });
});
