'use client';

import type { ReactNode } from 'react';
import { QueryProvider } from './QueryProvider';
import { ThemeProvider } from './ThemeProvider';

/**
 * Every client-side provider, composed once in the root layout.
 *
 * Order (outermost first): theme → query → [services] → [session] → children.
 */
export function RootProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        {/*
          TODO(post-merge, B09): wrap `children` with the providers from @hrms/app-core:
            <ServicesBridge>      ./ServicesBridge.tsx: binds app-core to src/lib/services.ts (mode → adapter)
              <SessionProvider>   session + data mode, persisted via src/lib/storage.ts
                {children}
              </SessionProvider>
            </ServicesBridge>
          and add <ToastProvider/> (sonner via @hrms/ui-web) next to them.
        */}
        {children}
      </QueryProvider>
    </ThemeProvider>
  );
}
