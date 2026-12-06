import { createContext, useContext } from 'react';
import type { AppController } from './app-controller';

export const AppControllerContext = createContext<AppController | null>(null);

/** The controller of the nearest `ServicesProvider`; throws a clear error outside one. */
export function useAppController(hook: string): AppController {
  const controller = useContext(AppControllerContext);
  if (!controller) {
    throw new Error(
      `${hook} must be used inside <ServicesProvider> (from @hrms/app-core). ` +
        'Wrap the app in <QueryClientProvider><ServicesProvider …>…</ServicesProvider></QueryClientProvider>.',
    );
  }
  return controller;
}
