'use client';

import { TooltipProvider } from '@hrms/ui-web';
import type { ReactNode } from 'react';
import { QueryProvider } from './QueryProvider';
import { ThemeProvider } from './ThemeProvider';
import { ToastProvider } from './ToastProvider';

/**
 * Every client-side provider, composed once in the root layout.
 *
 * Order (outermost first): theme → tooltips → query → [services] → [session] → children,
 * with the toaster mounted once next to them.
 */
export function RootProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <QueryProvider>
          {/*
            TODO(B09): wrap `children` with the providers from @hrms/app-core:
              <ServicesBridge>      ./ServicesBridge.tsx: binds app-core to src/lib/services.ts (mode → adapter)
                <SessionProvider>   session + data mode, persisted via src/lib/storage.ts
                  {children}
                </SessionProvider>
              </ServicesBridge>
          */}
          {children}
          <ToastProvider />
        </QueryProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
