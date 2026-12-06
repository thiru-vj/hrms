import { toAppError } from '@hrms/data-access';
import type { AppError, HrmsServices, LoginInput, StorageDriver } from '@hrms/data-access';
import { DATA_MODES } from '@hrms/domain';
import type { AuthSession, CurrentUser, DataMode, PersonaKey } from '@hrms/domain';
import type { QueryClient } from '@tanstack/react-query';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import { createSessionStore, persistMode, readPersistedMode } from '../session/session-store';
import type { SessionStore } from '../session/session-store';

/** Builds the services for a mode (the app's composition root, injected). */
export type CreateServicesForMode = (mode: DataMode) => Promise<HrmsServices>;

export type ServicesStatus = 'loading' | 'ready' | 'error';

export interface ServicesState {
  status: ServicesStatus;
  /** The current services; kept while a new mode is building. */
  services: HrmsServices | null;
  /** Why the last build failed (`status === 'error'`). */
  error: AppError | null;
  /** The mode being built or in use. */
  mode: DataMode;
}

export interface SessionActions {
  /** Ask the adapter for an existing session (startup, after reset). Never throws. */
  restore(): Promise<CurrentUser | null>;
  /** Demo sign-in. Throws `AppError`; the cache is cleared on success. */
  loginAsPersona(persona: PersonaKey): Promise<AuthSession>;
  /** Live sign-in. Throws `AppError`; the cache is cleared on success. */
  login(input: LoginInput): Promise<AuthSession>;
  /** Sign out (best effort on the server) and clear the cache. Never throws. */
  logout(): Promise<void>;
  /**
   * Change data mode (doc 11 §8): logout → `queryClient.clear()` → rebuild services →
   * set mode. Throws `AppError` when the new mode's services cannot be built (the mode is
   * still switched, with `status: 'error'`, so the UI never silently falls back).
   */
  switchMode(mode: DataMode): Promise<void>;
  /** Local sign-out after an `unauthenticated` error (no server call). */
  expire(): void;
}

export interface AppControllerOptions {
  queryClient: QueryClient;
  storage: StorageDriver;
  createServicesForMode: CreateServicesForMode;
  /** Used when no valid mode is persisted under `hrms.mode`. */
  initialMode: DataMode;
  /** Modes this deployment offers; a persisted mode outside them is ignored. */
  availableModes?: readonly DataMode[];
  /** Restore the session as soon as services are ready. Default `true`. */
  autoRestore?: boolean;
}

export interface AppController {
  session: SessionStore;
  services: StoreApi<ServicesState>;
  actions: SessionActions;
  /** Read the persisted mode, build its services, restore the session. Idempotent. */
  start(): Promise<void>;
  /** Build the current mode's services again (after an error). */
  retry(): Promise<void>;
}

/**
 * The non-React core of `ServicesProvider`: services lifecycle + session actions.
 * Kept free of React so the mode-switch rules are easy to test.
 */
export function createAppController(options: AppControllerOptions): AppController {
  const { queryClient, storage, createServicesForMode } = options;
  const availableModes = options.availableModes ?? DATA_MODES;
  const autoRestore = options.autoRestore ?? true;
  const session = createSessionStore({ mode: options.initialMode });
  const services = createStore<ServicesState>()(() => ({
    status: 'loading',
    services: null,
    error: null,
    mode: options.initialMode,
  }));
  let generation = 0;
  let started: Promise<void> | null = null;

  const current = (): HrmsServices | null => services.getState().services;

  const signedOut = (): void => {
    session.setState({ status: 'anonymous', user: null });
  };

  /** Build and commit the services for `mode`; stale builds are dropped. */
  const build = async (mode: DataMode): Promise<boolean> => {
    generation += 1;
    const mine = generation;
    services.setState({ status: 'loading', error: null, mode });
    try {
      const built = await createServicesForMode(mode);
      if (mine !== generation) return false;
      services.setState({ status: 'ready', services: built, error: null, mode });
      session.setState({ mode });
      return true;
    } catch (error) {
      if (mine !== generation) return false;
      const appError = toAppError(error);
      services.setState({ status: 'error', services: null, error: appError, mode });
      session.setState({ mode, status: 'anonymous', user: null });
      throw appError;
    }
  };

  const authenticate = async (signIn: (s: HrmsServices) => Promise<AuthSession>) => {
    const s = current();
    if (!s) throw toAppError(new Error('Services are not ready.'));
    try {
      const result = await signIn(s);
      queryClient.clear();
      session.setState({ status: 'authenticated', user: result.user });
      return result;
    } catch (error) {
      throw toAppError(error);
    }
  };

  const actions: SessionActions = {
    async restore() {
      const s = current();
      if (!s) {
        signedOut();
        return null;
      }
      session.setState({ status: 'restoring' });
      try {
        const result = await s.auth.getSession();
        if (current() !== s) return session.getState().user;
        session.setState(
          result
            ? { status: 'authenticated', user: result.user }
            : { status: 'anonymous', user: null },
        );
        return result?.user ?? null;
      } catch {
        if (current() === s) signedOut();
        return null;
      }
    },

    loginAsPersona: (persona) => authenticate((s) => s.auth.loginAsPersona(persona)),
    login: (input) => authenticate((s) => s.auth.login(input)),

    async logout() {
      const s = current();
      try {
        await s?.auth.logout();
      } catch {
        // Signing out locally must always work, even when the server is unreachable.
      }
      queryClient.clear();
      signedOut();
    },

    async switchMode(mode) {
      const state = services.getState();
      if (mode === state.mode && state.status === 'ready') return;
      await actions.logout();
      queryClient.clear();
      await persistMode(storage, mode);
      await build(mode);
      signedOut();
    },

    expire() {
      if (session.getState().status !== 'authenticated') return;
      queryClient.clear();
      signedOut();
    },
  };

  const buildAndRestore = async (mode: DataMode): Promise<void> => {
    try {
      if (!(await build(mode))) return;
    } catch {
      return; // the error is in the services store
    }
    if (autoRestore) await actions.restore();
  };

  return {
    session,
    services,
    actions,
    start() {
      started ??= (async () => {
        const mode = (await readPersistedMode(storage, availableModes)) ?? options.initialMode;
        await buildAndRestore(mode);
      })();
      return started;
    },
    retry: () => buildAndRestore(services.getState().mode),
  };
}
