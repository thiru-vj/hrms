import { describe, expect, it, vi } from 'vitest';
import { isAppError } from '../errors/app-error';
import type { HrmsServices } from '../services';
import { SERVICE_NAMES } from '../services';
import { createMemoryStorage } from '../storage/storage-driver';
import { createFixedClock, systemClock } from './clock';
import { createServices } from './create-services';
import type { AdapterContext, AdapterLoaders } from './create-services';
import { DEFAULT_RUNTIME_CONFIG, parseDataModes, parseLatencyRange } from './runtime-config';
import { createStubService } from './stub-service';

function stubServices(): HrmsServices {
  return Object.fromEntries(
    SERVICE_NAMES.map((n) => [n, createStubService(n)]),
  ) as unknown as HrmsServices;
}

describe('createServices', () => {
  const storage = createMemoryStorage();

  it('builds services through the registered loader with a full context', async () => {
    const services = stubServices();
    const loader = vi.fn(() => Promise.resolve(services));
    const clock = createFixedClock('2026-12-05T09:00:00Z');
    const result = await createServices({
      mode: 'demo',
      config: DEFAULT_RUNTIME_CONFIG,
      storage,
      loaders: { demo: loader },
      clock,
    });
    expect(result).toBe(services);
    expect(loader).toHaveBeenCalledWith({
      mode: 'demo',
      config: DEFAULT_RUNTIME_CONFIG,
      storage,
      clock,
    });
  });

  it('defaults to the system clock', async () => {
    const loader = vi.fn((_ctx: AdapterContext) => Promise.resolve(stubServices()));
    await createServices({
      mode: 'demo',
      config: DEFAULT_RUNTIME_CONFIG,
      storage,
      loaders: { demo: loader },
    });
    expect(loader.mock.calls[0]?.[0].clock).toBe(systemClock);
  });

  it.each([
    ['no loader registered', { dataModes: ['demo', 'live'] as const }, {}],
    [
      'mode disabled by config',
      { dataModes: ['demo'] as const },
      { live: () => Promise.resolve(stubServices()) },
    ],
    [
      'no modes enabled',
      { dataModes: [] as const },
      { live: () => Promise.resolve(stubServices()) },
    ],
  ])('throws MODE_NOT_AVAILABLE: %s', async (_name, config, loaders: AdapterLoaders) => {
    const error = await createServices({
      mode: 'live',
      config: { ...DEFAULT_RUNTIME_CONFIG, ...config },
      storage,
      loaders,
    }).catch((e: unknown) => e);
    expect(isAppError(error)).toBe(true);
    expect(error).toMatchObject({ kind: 'server', code: 'MODE_NOT_AVAILABLE' });
  });
});

describe('createStubService', () => {
  it('rejects every method with an AppError naming the method', async () => {
    const leave = createStubService('leave');
    await expect(leave.types()).rejects.toMatchObject({
      kind: 'server',
      code: 'NOT_IMPLEMENTED_IN_DEMO',
      message: 'leave.types is not implemented in this mode yet.',
      details: { service: 'leave', method: 'types' },
    });
    await expect(
      createStubService('auth', 'NOT_SUPPORTED_IN_MODE').listPersonas(),
    ).rejects.toMatchObject({
      code: 'NOT_SUPPORTED_IN_MODE',
    });
  });

  it('is not thenable and throws synchronously for system.getDataMode', () => {
    expect((createStubService('me') as unknown as { then?: unknown }).then).toBeUndefined();
    expect(() => createStubService('system').getDataMode()).toThrow(/system.getDataMode/);
  });
});

describe('runtime config parsing', () => {
  it.each([
    ['150-500', { min: 150, max: 500 }],
    [' 200 ', { min: 200, max: 200 }],
    ['0-0', { min: 0, max: 0 }],
    ['500-150', null],
    ['fast', null],
  ])('latency %j → %j', (value, expected) => {
    expect(parseLatencyRange(value)).toEqual(expected);
  });

  it('data modes', () => {
    expect(parseDataModes('demo,live')).toEqual(['demo', 'live']);
    expect(parseDataModes(' LIVE , demo, live, mars')).toEqual(['demo', 'live']);
    expect(parseDataModes('')).toEqual([]);
  });
});

describe('clock and memory storage', () => {
  it('fixed clock', () => {
    const clock = createFixedClock('2026-12-05T09:00:00Z');
    clock.advance(60_000);
    expect(clock.now().toISOString()).toBe('2026-12-05T09:01:00.000Z');
    clock.set('2027-01-01T00:00:00Z');
    expect(clock.now().toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(systemClock.now()).toBeInstanceOf(Date);
  });

  it('memory storage', async () => {
    const storage = createMemoryStorage({ 'hrms.mode': 'demo' });
    await storage.set('hrms.demo.db.v1', '{}');
    expect(await storage.get('hrms.demo.db.v1')).toBe('{}');
    expect(await storage.get('missing')).toBeNull();
    expect((await storage.keys('hrms.demo')).sort()).toEqual(['hrms.demo.db.v1']);
    expect((await storage.keys()).sort()).toEqual(['hrms.demo.db.v1', 'hrms.mode']);
    await storage.remove('hrms.mode');
    expect(storage.snapshot()).toEqual({ 'hrms.demo.db.v1': '{}' });
    storage.clear();
    expect(storage.snapshot()).toEqual({});
  });
});
