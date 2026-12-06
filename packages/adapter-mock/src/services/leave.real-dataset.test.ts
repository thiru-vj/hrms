import { createMemoryStorage } from '@hrms/data-access';
import { replayLedger } from '@hrms/domain';
import { addDays } from '@hrms/shared-utils';
import { describe, expect, it } from 'vitest';
import { createMockAdapter } from '../create-mock-services';

/**
 * Group D on the REAL generated dataset (what the demo shows): the seeded queues line up
 * with the generator's leave scripts and the persona journey works end to end.
 */
describe('leave + approvals on the generated demo dataset', () => {
  it('Jordan applies → Sam approves → an admin approves → APPROVED and deducted', async () => {
    const handle = await createMockAdapter({ storage: createMemoryStorage(), saveDebounceMs: 0 });
    const s = handle.services;

    await s.auth.loginAsPersona('manager');
    const samQueue = await s.approvals.pendingCount();
    expect(samQueue).toBeGreaterThan(0);
    await s.auth.loginAsPersona('admin');
    expect(await s.approvals.pendingCount()).toBeGreaterThan(0);

    await s.auth.loginAsPersona('staff');
    const casual = (await s.leave.types()).find((t) => t.code === 'CASUAL');
    if (!casual) throw new Error('no CASUAL type');
    const before = (await s.leave.myBalances()).find((b) => b.leaveType.id === casual.id);
    // The first free working day at least two weeks out (same leave year as today's balance).
    const today = handle.ctx.clock.today();
    let date = addDays(today, 14);
    for (let i = 0; i < 60; i += 1) {
      const preview = await s.leave.preview({
        leaveTypeId: casual.id,
        startDate: date,
        endDate: date,
        startSession: 'FULL',
        endSession: 'FULL',
      });
      if (preview.canSubmit && preview.days === 1) break;
      date = addDays(date, 1);
    }
    const applied = await s.leave.apply({
      leaveTypeId: casual.id,
      startDate: date,
      endDate: date,
      startSession: 'FULL',
      endSession: 'FULL',
      reason: 'Integration test.',
    });

    await s.auth.loginAsPersona('manager');
    expect(await s.approvals.pendingCount()).toBe(samQueue + 1);
    const step1 = await s.leave.approve(applied.id, { comment: null, version: applied.version });
    await s.auth.loginAsPersona('admin');
    const approved = await s.leave.approve(applied.id, { comment: null, version: step1.version });
    expect(approved.status).toBe('APPROVED');

    await s.auth.loginAsPersona('staff');
    const after = (await s.leave.myBalances()).find((b) => b.leaveType.id === casual.id);
    if (!before || !after) throw new Error('no CASUAL balance');
    if (after.leaveYear === before.leaveYear) {
      expect(after.used).toBe(before.used + 1);
      expect(after.available).toBe(before.available - 1);
    }

    for (const balance of handle.db.get('leaveBalances')) {
      const replayed = replayLedger(
        handle.db.query('leaveLedger', (t) => t.leaveBalanceId === balance.id),
      );
      expect(replayed.used, balance.id).toBe(balance.used);
      expect(replayed.pending, balance.id).toBe(balance.pending);
    }
    handle.dispose();
  }, 30_000);
});
