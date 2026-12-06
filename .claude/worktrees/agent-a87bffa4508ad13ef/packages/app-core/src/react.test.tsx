import { createTestMockAdapter } from '@hrms/adapter-mock/testing';
import type { TestMockAdapter } from '@hrms/adapter-mock/testing';
import { createMemoryStorage } from '@hrms/data-access';
import type { PersonaKey } from '@hrms/domain';
import { QueryClientProvider } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useForgotPassword, useLoginAsPersona, useResetPassword } from './features/auth';
import { useMe } from './features/me';
import { Can, useCan, usePermission } from './permissions';
import { createQueryClient } from './query/query-client';
import { ServicesGate, ServicesProvider, useServices } from './services';
import { useCurrentUser, useDataMode, useSession, useSessionActions } from './session';

let adapter: TestMockAdapter;
let queryClient: QueryClient;

afterEach(() => {
  cleanup();
  queryClient.clear();
  adapter.dispose();
});

async function wrapper(): Promise<(props: { children: ReactNode }) => ReactNode> {
  adapter = await createTestMockAdapter();
  queryClient = createQueryClient({ config: { defaultOptions: { queries: { retry: false } } } });
  const storage = createMemoryStorage();
  return function Wrapper({ children }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ServicesProvider
          createServicesForMode={() => Promise.resolve(adapter.services)}
          storage={storage}
          initialMode="demo"
        >
          <ServicesGate fallback={<p>loading</p>}>{children}</ServicesGate>
        </ServicesProvider>
      </QueryClientProvider>
    );
  };
}

function Panel() {
  return (
    <>
      <Can permission="audit:read" fallback={<span>no-audit</span>}>
        <span>audit</span>
      </Can>
      <Can permission="leave:approve" fallback={<span>no-approve</span>}>
        <span>approve</span>
      </Can>
      <Can permission={['audit:read', 'leave:apply']} match="any">
        <span>any</span>
      </Can>
    </>
  );
}

function LoginAs({ persona }: { persona: PersonaKey }) {
  const { status } = useSession();
  const login = useLoginAsPersona();
  if (status === 'anonymous' && login.isIdle) login.mutate(persona);
  return status === 'authenticated' ? <Panel /> : <p>{status}</p>;
}

describe('<Can> per persona (mock adapter + fixture)', () => {
  it.each([
    ['admin', ['audit', 'approve', 'any']],
    ['manager', ['no-audit', 'approve', 'any']],
    ['staff', ['no-audit', 'no-approve', 'any']],
  ] as const)('%s', async (persona, expected) => {
    const Wrapper = await wrapper();
    render(<LoginAs persona={persona} />, { wrapper: Wrapper });
    for (const text of expected) expect(await screen.findByText(text)).toBeTruthy();
  });

  it('renders the fallback when signed out', async () => {
    const Wrapper = await wrapper();
    render(<Panel />, { wrapper: Wrapper });
    expect(await screen.findByText('no-audit')).toBeTruthy();
    expect(screen.queryByText('any')).toBeNull();
  });
});

describe('hooks', () => {
  it('session, me, permissions and logout', async () => {
    const Wrapper = await wrapper();
    const { result } = renderHook(
      () => ({
        mode: useDataMode(),
        user: useCurrentUser(),
        actions: useSessionActions(),
        me: useMe(),
        canApprove: usePermission('leave:approve'),
        can: useCan(),
        services: useServices(),
      }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current.user).toBeNull();
    });
    expect(result.current.mode).toBe('demo');
    expect(result.current.services.system.getDataMode()).toBe('demo');

    await act(() => result.current.actions.loginAsPersona('manager'));
    expect(result.current.user?.personaKey).toBe('manager');
    expect(result.current.canApprove).toBe(true);
    expect(result.current.can('audit:read')).toBe(false);
    await waitFor(() => {
      expect(result.current.me.data?.id).toBe('usr-sam-patel');
    });

    await act(() => result.current.actions.logout());
    expect(result.current.user).toBeNull();
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .every((q) => q.state.data === undefined),
    ).toBe(true);
  });

  it('password reset hooks surface the adapter error (demo: NOT_SUPPORTED_IN_MODE)', async () => {
    const Wrapper = await wrapper();
    const { result } = renderHook(
      () => ({ forgot: useForgotPassword(), reset: useResetPassword() }),
      { wrapper: Wrapper },
    );
    await waitFor(() => {
      expect(result.current).not.toBeNull();
    });
    await expect(
      result.current.forgot.mutateAsync({ workspace: 'lumen', email: 'a@b.co' }),
    ).rejects.toMatchObject({ code: 'NOT_SUPPORTED_IN_MODE' });
    await expect(
      result.current.reset.mutateAsync({ token: 't', newPassword: 'long-enough-pass' }),
    ).rejects.toMatchObject({ code: 'NOT_SUPPORTED_IN_MODE' });
  });

  it('useServices throws a clear error outside the provider', () => {
    expect(() => renderHook(() => useServices())).toThrow(/inside <ServicesProvider>/);
  });
});
