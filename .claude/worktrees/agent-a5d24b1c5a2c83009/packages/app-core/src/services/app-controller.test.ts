import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import { AppError, createMemoryStorage } from '@hrms/data-access';
import type { HrmsServices } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../query/query-client';
import { MODE_STORAGE_KEY } from '../session/session-store';
import { createAppController } from './app-controller';

async function setup(options: { persisted?: DataMode; liveFails?: boolean } = {}) {
  const storage = createMemoryStorage(
    options.persisted ? { [MODE_STORAGE_KEY]: options.persisted } : {},
  );
  const demo = await createTestMockAdapter();
  const live = await createTestMockAdapter();
  const queryClient = createQueryClient();
  const createServicesForMode = vi.fn((mode: DataMode): Promise<HrmsServices> => {
    if (mode === 'live' && options.liveFails) {
      return Promise.reject(new AppError('server', 'LIVE_NOT_CONFIGURED'));
    }
    return Promise.resolve(mode === 'demo' ? demo.services : live.services);
  });
  const controller = createAppController({
    queryClient,
    storage,
    createServicesForMode,
    initialMode: 'demo',
  });
  return { controller, queryClient, storage, demo, createServicesForMode };
}

describe('app controller', () => {
  it('starts in the initial mode, builds services and restores the session', async () => {
    const { controller, demo } = await setup();
    await demo.services.auth.loginAsPersona('manager');
    await controller.start();
    await controller.start(); // idempotent
    expect(controller.services.getState()).toMatchObject({ status: 'ready', mode: 'demo' });
    expect(controller.session.getState()).toMatchObject({
      mode: 'demo',
      status: 'authenticated',
      user: { personaKey: 'manager' },
    });
  });

  it('prefers the persisted mode', async () => {
    const { controller, createServicesForMode } = await setup({ persisted: 'live' });
    await controller.start();
    expect(createServicesForMode).toHaveBeenCalledWith('live');
    expect(controller.session.getState().mode).toBe('live');
  });

  it('login clears the cache and sets the user; logout clears both', async () => {
    const { controller, queryClient } = await setup();
    await controller.start();
    queryClient.setQueryData(['demo', 'stale'], 1);
    await controller.actions.loginAsPersona('staff');
    expect(queryClient.getQueryData(['demo', 'stale'])).toBeUndefined();
    expect(controller.session.getState()).toMatchObject({
      status: 'authenticated',
      user: { personaKey: 'staff' },
    });

    queryClient.setQueryData(['demo', 'mine'], 1);
    await controller.actions.logout();
    expect(queryClient.getQueryData(['demo', 'mine'])).toBeUndefined();
    expect(controller.session.getState()).toMatchObject({ status: 'anonymous', user: null });
  });

  it('switchMode: logout → clear cache → rebuild services → set mode (persisted)', async () => {
    const { controller, queryClient, storage, demo, createServicesForMode } = await setup();
    await controller.start();
    await controller.actions.loginAsPersona('admin');
    queryClient.setQueryData(['demo', 'employees', 'list', {}], ['x']);

    await controller.actions.switchMode('live');

    expect(await demo.services.auth.getSession()).toBeNull(); // logged out on the old adapter
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(createServicesForMode).toHaveBeenLastCalledWith('live');
    expect(controller.services.getState()).toMatchObject({ status: 'ready', mode: 'live' });
    expect(controller.session.getState()).toEqual({
      mode: 'live',
      status: 'anonymous',
      user: null,
    });
    expect(storage.snapshot()[MODE_STORAGE_KEY]).toBe('live');
  });

  it('a failing mode is reported, never silently replaced by demo', async () => {
    const { controller } = await setup({ liveFails: true });
    await controller.start();
    await expect(controller.actions.switchMode('live')).rejects.toMatchObject({
      code: 'LIVE_NOT_CONFIGURED',
    });
    expect(controller.services.getState()).toMatchObject({
      status: 'error',
      mode: 'live',
      services: null,
      error: { code: 'LIVE_NOT_CONFIGURED' },
    });
    expect(controller.session.getState()).toMatchObject({ mode: 'live', status: 'anonymous' });
    await controller.actions.switchMode('demo');
    expect(controller.services.getState()).toMatchObject({ status: 'ready', mode: 'demo' });
  });

  it('expire signs out locally only when authenticated', async () => {
    const { controller, queryClient } = await setup();
    await controller.start();
    await controller.actions.loginAsPersona('staff');
    queryClient.setQueryData(['demo', 'x'], 1);
    controller.actions.expire();
    expect(controller.session.getState().status).toBe('anonymous');
    expect(queryClient.getQueryData(['demo', 'x'])).toBeUndefined();
  });

  it('login errors are AppErrors and leave the session anonymous', async () => {
    const { controller } = await setup();
    await controller.start();
    await expect(
      controller.actions.login({ workspace: 'w', email: 'a@b.c', password: 'p' }),
    ).rejects.toMatchObject({ code: 'NOT_SUPPORTED_IN_MODE' });
    expect(controller.session.getState().status).toBe('anonymous');
  });
});
