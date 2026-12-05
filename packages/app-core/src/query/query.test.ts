import { AppError, APP_ERROR_KINDS } from '@hrms/data-access';
import type { AppErrorKind } from '@hrms/data-access';
import { describe, expect, it, vi } from 'vitest';
import { authKeys } from '../features/auth';
import { employeeKeys } from '../features/employees';
import { leaveKeys } from '../features/leave';
import { meKeys } from '../features/me';
import { createFeatureKeys, queryKeys } from './keys';
import { createQueryClient, onUnauthenticated, shouldRetry } from './query-client';

describe('query keys', () => {
  it('prefix every key with the mode', () => {
    expect(employeeKeys.list('demo', { page: 1 })).toEqual([
      'demo',
      'employees',
      'list',
      { page: 1 },
    ]);
    expect(employeeKeys.detail('live', 'e-1')).toEqual(['live', 'employees', 'detail', 'e-1']);
    expect(leaveKeys.balances('demo', 'me', 2026)).toEqual([
      'demo',
      'leave',
      'balances',
      'me',
      2026,
    ]);
    expect(meKeys.current('demo')).toEqual(['demo', 'me', 'current']);
    expect(authKeys.personas('live')[0]).toBe('live');
    expect(queryKeys.root('demo')).toEqual(['demo']);
  });

  it('keys of the feature start with its `all` prefix', () => {
    const keys = createFeatureKeys('things');
    for (const key of [
      keys.lists('demo'),
      keys.list('demo', {}),
      keys.detail('demo', 'x'),
      keys.scoped('demo', 'a', 1),
    ]) {
      expect(key.slice(0, 2)).toEqual(keys.all('demo'));
    }
  });
});

describe('QueryClient retry policy', () => {
  const error = (kind: AppErrorKind) => new AppError(kind, 'X');

  it.each(['validation', 'unauthenticated', 'forbidden', 'not_found', 'conflict'] as const)(
    'never retries %s',
    (kind) => {
      expect(shouldRetry(0, error(kind))).toBe(false);
    },
  );

  it.each(
    APP_ERROR_KINDS.filter(
      (k) => !['validation', 'unauthenticated', 'forbidden', 'not_found', 'conflict'].includes(k),
    ),
  )('retries %s twice', (kind) => {
    expect(shouldRetry(0, error(kind))).toBe(true);
    expect(shouldRetry(1, error(kind))).toBe(true);
    expect(shouldRetry(2, error(kind))).toBe(false);
  });

  it('is the default for queries; mutations never retry', () => {
    const client = createQueryClient();
    const defaults = client.getDefaultOptions();
    expect(defaults.queries?.retry).toBe(shouldRetry);
    expect(defaults.mutations?.retry).toBe(false);
  });

  it('runs unauthenticated handlers on query errors only for that kind', async () => {
    const option = vi.fn();
    const client = createQueryClient({ onUnauthenticated: option });
    const registered = vi.fn();
    const off = onUnauthenticated(client, registered);
    await client
      .query({
        queryKey: ['demo', 'x'],
        queryFn: () => Promise.reject(new AppError('forbidden', 'FORBIDDEN')),
      })
      .catch(() => undefined);
    expect(registered).not.toHaveBeenCalled();
    await client
      .query({
        queryKey: ['demo', 'y'],
        queryFn: () => Promise.reject(new AppError('unauthenticated', 'UNAUTHENTICATED')),
      })
      .catch(() => undefined);
    expect(option).toHaveBeenCalledTimes(1);
    expect(registered).toHaveBeenCalledTimes(1);
    off();
    await client
      .query({
        queryKey: ['demo', 'z'],
        queryFn: () => Promise.reject(new AppError('unauthenticated', 'UNAUTHENTICATED')),
      })
      .catch(() => undefined);
    expect(registered).toHaveBeenCalledTimes(1);
  });
});
