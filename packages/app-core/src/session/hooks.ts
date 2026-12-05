import type { CurrentUser, DataMode } from '@hrms/domain';
import { useStore } from 'zustand';
import type { SessionActions } from '../services/app-controller';
import { useAppController } from '../services/context';
import type { SessionState } from './session-store';

/** Select from the session store of the nearest `ServicesProvider`. */
export function useSessionStore<T>(selector: (state: SessionState) => T): T {
  return useStore(useAppController('useSessionStore').session, selector);
}

/** `{ restore, loginAsPersona, login, logout, switchMode, expire }` (stable). */
export function useSessionActions(): SessionActions {
  return useAppController('useSessionActions').actions;
}

export interface SessionView extends SessionState, SessionActions {}

/** Session state plus actions. */
export function useSession(): SessionView {
  const controller = useAppController('useSession');
  const state = useStore(controller.session);
  return { ...state, ...controller.actions };
}

export function useCurrentUser(): CurrentUser | null {
  return useSessionStore((s) => s.user);
}

export function useDataMode(): DataMode {
  return useSessionStore((s) => s.mode);
}
