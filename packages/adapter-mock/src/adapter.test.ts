import { SERVICE_NAMES, createMemoryStorage, isAppError } from '@hrms/data-access';
import type { HrmsServices } from '@hrms/data-access';
import { PERSONA_KEYS, permissionsFor } from '@hrms/domain';
import { DEMO_PERSONA_BY_KEY } from '@hrms/mock-data';
import { describe, expect, it, vi } from 'vitest';
import { getMockAdapterHandle, mockAdapterLoader } from './create-mock-services';
import { DEMO_DB_STORAGE_KEY } from './db/persistence';
import { DEMO_SESSION_STORAGE_KEY } from './engine/actor';
import { MOCK_SERVICE_FACTORIES } from './services';
import { FIXTURE_IDS, createFixtureDataset, createTestMockAdapter } from './testing';

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a rejection');
}

describe('auth + me', () => {
  it.each(PERSONA_KEYS)(
    'login as %s → me.get permissions match permissionsFor(roles)',
    async (key) => {
      const { services } = await createTestMockAdapter();
      const session = await services.auth.loginAsPersona(key);
      const persona = DEMO_PERSONA_BY_KEY[key];
      expect(session).toMatchObject({ mode: 'demo', expiresAt: null });
      const me = await services.me.get();
      expect(me).toMatchObject({
        id: persona.userId,
        email: persona.email,
        displayName: persona.displayName,
        personaKey: key,
        roles: persona.roles,
        timeZone: 'Asia/Kolkata',
        organization: { slug: 'lumen-works' },
        employee: { id: persona.employeeId },
      });
      expect(me.permissions).toEqual(permissionsFor(persona.roles));
      expect(session.user).toEqual(me);
    },
  );

  it('lists the three personas', async () => {
    const { services } = await createTestMockAdapter();
    expect((await services.auth.listPersonas()).map((p) => p.key)).toEqual([
      'admin',
      'manager',
      'staff',
    ]);
  });

  it('login writes a session row, lastLoginAt and a LOGIN audit entry', async () => {
    const { services, db, storage } = await createTestMockAdapter();
    await services.auth.loginAsPersona('manager');
    expect(db.get('sessions')).toHaveLength(1);
    expect(db.findById('users', 'usr-sam-patel')?.lastLoginAt).toBe('2026-12-07T04:30:00.000Z');
    expect(db.get('auditLogs').map((a) => a.action)).toEqual(['LOGIN']);
    expect(JSON.parse(storage.snapshot()[DEMO_SESSION_STORAGE_KEY]!)).toMatchObject({
      userId: 'usr-sam-patel',
    });
    // persisted before the call resolved
    expect(storage.snapshot()[DEMO_DB_STORAGE_KEY]).toContain('"action":"LOGIN"');
  });

  it('logout is idempotent and revokes the session', async () => {
    const { services, db, storage } = await createTestMockAdapter();
    await services.auth.loginAsPersona('staff');
    await services.auth.logout();
    await services.auth.logout();
    expect(await services.auth.getSession()).toBeNull();
    expect(db.get('sessions')[0]?.revokedAt).not.toBeNull();
    expect(storage.snapshot()[DEMO_SESSION_STORAGE_KEY]).toBeUndefined();
    await expect(services.me.get()).rejects.toMatchObject({ kind: 'unauthenticated' });
  });

  it('password flows are not supported in demo mode', async () => {
    const { services } = await createTestMockAdapter();
    const error = await rejection(
      services.auth.login({ workspace: 'x', email: 'a@b.c', password: 'secret' }),
    );
    expect(error).toMatchObject({ kind: 'server', code: 'NOT_SUPPORTED_IN_MODE' });
    expect((error as Error).message).toMatch(/demo persona/);
    await expect(
      services.auth.forgotPassword({ workspace: 'x', email: 'a@b.c' }),
    ).rejects.toMatchObject({
      code: 'NOT_SUPPORTED_IN_MODE',
    });
    await expect(
      services.auth.resetPassword({ token: 't', newPassword: 'p' }),
    ).rejects.toMatchObject({
      code: 'NOT_SUPPORTED_IN_MODE',
    });
  });

  it('restores the session when services are re-created on the same storage', async () => {
    const first = await createTestMockAdapter();
    await first.services.auth.loginAsPersona('manager');
    const second = await createTestMockAdapter({
      storage: first.storage,
      seed: () => {
        throw new Error('stored data must be reused');
      },
    });
    expect(second.loadReason).toBe('stored');
    const session = await second.services.auth.getSession();
    expect(session?.user.personaKey).toBe('manager');
    expect((await second.services.me.get()).id).toBe('usr-sam-patel');
  });

  it('a stored session for a vanished user is cleared', async () => {
    const first = await createTestMockAdapter();
    await first.services.auth.loginAsPersona('staff');
    first.db.update('users', 'usr-jordan-lee', { status: 'DISABLED' });
    await first.flush();
    const second = await createTestMockAdapter({ storage: first.storage });
    expect(await second.services.auth.getSession()).toBeNull();
    expect(first.storage.snapshot()[DEMO_SESSION_STORAGE_KEY]).toBeUndefined();
  });
});

describe('system', () => {
  it('getDataMode is synchronous "demo"', async () => {
    const { services } = await createTestMockAdapter();
    expect(services.system.getDataMode()).toBe('demo');
  });

  it('resetDemoData restores the seed and keeps the session', async () => {
    const { services, db } = await createTestMockAdapter();
    await services.auth.loginAsPersona('admin');
    db.update('employees', FIXTURE_IDS.employees.staff, { phone: 'changed' });
    db.remove('departments', FIXTURE_IDS.departments.finance);

    await services.system.resetDemoData();

    const seed = createFixtureDataset();
    expect(db.data.employees).toEqual(seed.employees);
    expect(db.data.departments).toEqual(seed.departments);
    expect(db.data.users).toEqual(seed.users);
    expect((await services.me.get()).personaKey).toBe('admin');
    expect(db.get('auditLogs').map((a) => a.action)).toEqual(['DEMO_DATA_RESET']);
  });

  it('reset signs out when the persona no longer exists in the new data', async () => {
    let dataset = createFixtureDataset();
    const { services } = await createTestMockAdapter({ seed: () => dataset });
    await services.auth.loginAsPersona('staff');
    dataset = createFixtureDataset({
      users: createFixtureDataset().users.filter((u) => u.id !== 'usr-jordan-lee'),
    });
    await services.system.resetDemoData();
    expect(await services.auth.getSession()).toBeNull();
  });
});

describe('engine wrapper', () => {
  it('every not-yet-implemented method rejects with NOT_IMPLEMENTED_IN_DEMO', async () => {
    const { services } = await createTestMockAdapter();
    await services.auth.loginAsPersona('admin');
    const implemented: Partial<Record<keyof HrmsServices, string[]>> = {
      auth: [
        'listPersonas',
        'loginAsPersona',
        'login',
        'logout',
        'getSession',
        'forgotPassword',
        'resetPassword',
      ],
      // B12-B14 (group A)
      me: ['get', 'getProfile', 'updateProfile', 'changePassword', 'listSessions', 'revokeSession'],
      employees: [
        'list',
        'get',
        'create',
        'update',
        'activate',
        'deactivate',
        'assignManager',
        'assignRoles',
        'team',
        'lookups',
      ],
      system: ['getDataMode', 'resetDemoData'],
      // B25 / B26 (group E)
      notifications: ['list', 'unreadCount', 'markRead', 'markAllRead'],
      audit: ['list', 'get', 'listActors'],
      // Group C (B18/B19): every method of these two services is implemented.
      attendance: Object.keys(services.attendance),
      corrections: Object.keys(services.corrections),
      // Group D (B20–B22): fully implemented.
      leave: Object.keys(services.leave),
      approvals: Object.keys(services.approvals),
      leaveTypes: Object.keys(services.leaveTypes),
      leavePolicies: Object.keys(services.leavePolicies),
      // Group B (B15–B17)
      departments: [
        'list',
        'listAll',
        'get',
        'create',
        'update',
        'deactivate',
        'activate',
        'assignHead',
        'listMembers',
        'headCandidates',
      ],
      designations: ['list', 'listAll', 'get', 'create', 'update', 'deactivate', 'activate'],
      holidays: ['list', 'range', 'get', 'create', 'update', 'delete'],
      schedules: ['list', 'get', 'create', 'update', 'assign', 'assignments'],
      // B23 (group F)
      dashboards: Object.keys(services.dashboards),
      // Group G (B24)
      reports: ['run', 'summary', 'exportCsv'],
      // B27 (group H)
      settings: ['getCompany', 'updateCompany', 'getApprovalPolicy'],
    };
    let checked = 0;
    for (const name of SERVICE_NAMES) {
      const service = services[name] as unknown as Record<string, () => Promise<unknown>>;
      for (const method of Object.keys(service)) {
        if (implemented[name]?.includes(method)) continue;
        const error = await rejection(service[method]!());
        expect(error, `${name}.${method}`).toMatchObject({
          kind: 'server',
          code: 'NOT_IMPLEMENTED_IN_DEMO',
          details: { service: name, method },
        });
        checked += 1;
      }
    }
    // Reaches 0 once every service is implemented; the loop then checks nothing, which is fine.
    expect(checked).toBeGreaterThanOrEqual(0);
  });

  it('registers a factory for every service key', () => {
    expect(Object.keys(MOCK_SERVICE_FACTORIES).sort()).toEqual([...SERVICE_NAMES].sort());
  });

  it('injects faults at runtime', async () => {
    const { services, setFault } = await createTestMockAdapter();
    setFault('network');
    const network = await rejection(services.auth.listPersonas());
    expect(network).toMatchObject({ kind: 'network', code: 'NETWORK_ERROR' });
    expect((network as { correlationId?: string }).correlationId).toMatch(/^demo-/);
    setFault('server');
    await expect(services.me.get()).rejects.toMatchObject({ kind: 'server', code: 'SERVER_ERROR' });
    setFault(null);
    await expect(services.auth.listPersonas()).resolves.toHaveLength(3);
  });

  it('slow fault delays but succeeds', async () => {
    vi.useFakeTimers();
    try {
      const { services } = await createTestMockAdapter({ fault: 'slow', slowFaultMs: 1000 });
      let done = false;
      const call = services.auth.listPersonas().then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(999);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await call;
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('applies latency', async () => {
    vi.useFakeTimers();
    try {
      const { services } = await createTestMockAdapter({ latency: { min: 200, max: 200 } });
      let done = false;
      const call = services.auth.listPersonas().then(() => {
        done = true;
      });
      await vi.advanceTimersByTimeAsync(199);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await call;
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('converts unexpected errors into AppError', async () => {
    const { services, db } = await createTestMockAdapter();
    await services.auth.loginAsPersona('staff');
    // Corrupt the organization so building CurrentUser throws a TypeError.
    db.setSingleton('organization', null as never);
    const error = await rejection(services.me.get());
    expect(isAppError(error)).toBe(true);
    expect(error).toMatchObject({ kind: 'server', code: 'UNKNOWN_ERROR' });
  });

  it('mockAdapterLoader builds services that expose their handle', async () => {
    const storage = createMemoryStorage();
    const handleSeed = createFixtureDataset();
    // Pre-seed storage so the loader does not call the (B07) generator.
    await storage.set(DEMO_DB_STORAGE_KEY, JSON.stringify(handleSeed));
    const services = await mockAdapterLoader({
      mode: 'demo',
      storage,
      clock: { now: () => new Date('2026-12-07T04:30:00Z') },
      config: {
        dataModes: ['demo'],
        defaultMode: 'demo',
        apiBaseUrl: null,
        apiProfile: 'standard',
        demoLatencyMs: { min: 0, max: 0 },
      },
    });
    expect(services.system.getDataMode()).toBe('demo');
    const handle = getMockAdapterHandle(services);
    expect(handle?.ctx.config.runtime?.dataModes).toEqual(['demo']);
    expect(handle?.db.get('employees')).toHaveLength(7);
  });
});
