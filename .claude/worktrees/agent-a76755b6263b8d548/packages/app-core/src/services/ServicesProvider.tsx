import type { HrmsServices, StorageDriver } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { onUnauthenticated } from '../query/query-client';
import { createAppController } from './app-controller';
import type { AppController, CreateServicesForMode, ServicesState } from './app-controller';
import { AppControllerContext, useAppController } from './context';

export interface ServicesProviderProps {
  /** Composition root: builds the services for a mode (dynamic import of the adapter). */
  createServicesForMode: CreateServicesForMode;
  /** Where the chosen mode is remembered (`hrms.mode`). */
  storage: StorageDriver;
  /** Mode used when none is persisted. */
  initialMode: DataMode;
  /** Modes this deployment offers (`NEXT_PUBLIC_DATA_MODES`). */
  availableModes?: readonly DataMode[];
  /** Restore the session once services are ready. Default `true`. */
  autoRestore?: boolean;
  children?: ReactNode;
}

/**
 * Builds the services for the current mode (async) and owns the session store.
 * Must sit inside a `QueryClientProvider`. Props are read once, on mount.
 * Children always render; gate data hooks with {@link ServicesGate}.
 */
export function ServicesProvider(props: ServicesProviderProps) {
  const queryClient = useQueryClient();
  const [controller] = useState<AppController>(() =>
    createAppController({
      queryClient,
      storage: props.storage,
      createServicesForMode: props.createServicesForMode,
      initialMode: props.initialMode,
      ...(props.availableModes ? { availableModes: props.availableModes } : {}),
      ...(props.autoRestore !== undefined ? { autoRestore: props.autoRestore } : {}),
    }),
  );

  useEffect(() => {
    void controller.start();
  }, [controller]);

  useEffect(
    () =>
      onUnauthenticated(queryClient, () => {
        controller.actions.expire();
      }),
    [queryClient, controller],
  );

  return (
    <AppControllerContext.Provider value={controller}>
      {props.children}
    </AppControllerContext.Provider>
  );
}

export interface ServicesStateView extends ServicesState {
  /** Build the current mode's services again. */
  retry: () => Promise<void>;
}

/** Loading / error state of the services (login page: "Server unavailable"). */
export function useServicesState(): ServicesStateView {
  const controller = useAppController('useServicesState');
  const state = useStore(controller.services);
  return { ...state, retry: () => controller.retry() };
}

/**
 * The services of the current mode. Throws outside `ServicesProvider`, and while the
 * services are not ready (render data hooks inside {@link ServicesGate}).
 */
export function useServices(): HrmsServices {
  const controller = useAppController('useServices');
  const state = useStore(controller.services);
  if (!state.services) {
    throw new Error(
      `Services for "${state.mode}" mode are not ready (status: ${state.status}). ` +
        'Render components that use data hooks inside <ServicesGate>.',
    );
  }
  return state.services;
}

export interface ServicesGateProps {
  /** Shown while the services are being built. */
  fallback?: ReactNode;
  /** Shown when the build failed. */
  errorFallback?: (
    error: NonNullable<ServicesState['error']>,
    retry: () => Promise<void>,
  ) => ReactNode;
  children?: ReactNode;
}

/** Renders children only once the services are ready. */
export function ServicesGate({ fallback = null, errorFallback, children }: ServicesGateProps) {
  const { status, services, error, retry } = useServicesState();
  if (status === 'error' && error)
    return <>{errorFallback ? errorFallback(error, retry) : fallback}</>;
  if (!services) return <>{fallback}</>;
  return <>{children}</>;
}
