import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateDemoDataset, summarizeDataset } from '../index';

const OPTIONS = { seed: 42, today: '2026-12-05', timeZone: 'Asia/Kolkata' } as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('generateDemoDataset determinism', () => {
  it('gives deep-equal output for the same inputs, without Math.random or Date.now', () => {
    const random = vi.spyOn(Math, 'random');
    const now = vi.spyOn(Date, 'now');
    const a = generateDemoDataset(OPTIONS);
    const b = generateDemoDataset({ ...OPTIONS });
    expect(b).toEqual(a);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(random).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
  });

  it('differs for a different seed', () => {
    const a = generateDemoDataset(OPTIONS);
    const b = generateDemoDataset({ ...OPTIONS, seed: 7 });
    expect(b).not.toEqual(a);
    expect(b.attendance.map((r) => r.checkInAt)).not.toEqual(a.attendance.map((r) => r.checkInAt));
    // Structure (ids of people) is stable across seeds.
    expect(b.employees.map((e) => e.id)).toEqual(a.employees.map((e) => e.id));
  });

  it('is JSON round-trippable', () => {
    const a = generateDemoDataset(OPTIONS);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });

  it('records the meta block', () => {
    expect(generateDemoDataset(OPTIONS).meta).toEqual({
      schemaVersion: 1,
      seed: 42,
      generatedFor: '2026-12-05',
      timeZone: 'Asia/Kolkata',
    });
  });

  it('rejects invalid input', () => {
    expect(() => generateDemoDataset({ ...OPTIONS, today: '2026-13-01' })).toThrow();
    expect(() => generateDemoDataset({ ...OPTIONS, timeZone: 'Mars/Base' })).toThrow();
  });
});

describe('summary counts', () => {
  it('are stable for seed 42', () => {
    expect(summarizeDataset(generateDemoDataset(OPTIONS))).toMatchInlineSnapshot(`
      {
        "admins": 3,
        "attendanceByStatus": {
          "ABSENT": 64,
          "ON_LEAVE": 56,
          "PRESENT": 2690,
        },
        "correctionsByStatus": {
          "APPROVED": 4,
          "CANCELLED": 1,
          "PENDING": 4,
          "REJECTED": 1,
        },
        "counts": {
          "attendance": 2810,
          "auditLogs": 255,
          "corrections": 10,
          "departments": 8,
          "designations": 15,
          "employees": 48,
          "holidays": 12,
          "leaveBalances": 192,
          "leaveLedger": 326,
          "leavePolicies": 4,
          "leaveRequests": 61,
          "leaveTypes": 4,
          "notifications": 318,
          "scheduleAssignments": 48,
          "schedules": 2,
          "sessions": 6,
          "users": 48,
        },
        "employeesByStatus": {
          "ACTIVE": 42,
          "INACTIVE": 3,
          "ON_NOTICE": 3,
        },
        "leaveRequestsByStatus": {
          "APPROVED": 36,
          "CANCELLED": 4,
          "PENDING": 17,
          "REJECTED": 4,
        },
        "pendingAtAdminStep": 9,
        "pendingAtManagerStep": 8,
      }
    `);
  });
});

describe('performance', () => {
  it('generates in well under the budget (300 ms target; 1500 ms CI bound)', () => {
    generateDemoDataset({ ...OPTIONS, seed: 1 }); // warm up module-level caches
    for (const timeZone of ['Asia/Kolkata', 'America/New_York']) {
      const start = performance.now();
      generateDemoDataset({ ...OPTIONS, timeZone });
      expect(performance.now() - start).toBeLessThan(1500);
    }
  });
});
