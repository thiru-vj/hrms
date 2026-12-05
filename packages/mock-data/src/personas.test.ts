import { can, permissionsFor } from '@hrms/domain';
import { describe, expect, it } from 'vitest';
import {
  DEMO_PERSONAS,
  DEMO_PERSONA_BY_KEY,
  STAFF_MANAGER_ID,
  STAFF_PERSONA,
  generateDemoDataset,
} from './index';

describe('personas', () => {
  it('has admin, manager and staff with unique stable ids', () => {
    expect(DEMO_PERSONAS.map((p) => p.key)).toEqual(['admin', 'manager', 'staff']);
    expect(new Set(DEMO_PERSONAS.map((p) => p.userId)).size).toBe(3);
    expect(new Set(DEMO_PERSONAS.map((p) => p.employeeId)).size).toBe(3);
    for (const p of DEMO_PERSONAS) {
      expect(DEMO_PERSONA_BY_KEY[p.key]).toBe(p);
      expect(p.roles).toContain(p.role);
    }
    expect(DEMO_PERSONA_BY_KEY.staff.employeeId).toBe('emp-jordan-lee');
    expect(STAFF_MANAGER_ID).toBe(DEMO_PERSONA_BY_KEY.manager.employeeId);
  });

  it('roles map to the expected permissions', () => {
    const perms = (key: 'admin' | 'manager' | 'staff') =>
      permissionsFor(DEMO_PERSONA_BY_KEY[key].roles);
    expect(can({ permissions: perms('admin') }, 'settings:manage')).toBe(true);
    expect(can({ permissions: perms('manager') }, 'leave:approve')).toBe(true);
    expect(can({ permissions: perms('staff') }, 'leave:approve')).toBe(false);
    expect(STAFF_PERSONA.highlights.length).toBeGreaterThan(0);
  });
});

describe('generateDemoDataset', () => {
  it('is a B07 placeholder', () => {
    expect(() =>
      generateDemoDataset({ seed: 1, today: '2026-12-05', timeZone: 'Asia/Kolkata' }),
    ).toThrow('Implemented in B07');
  });
});
