'use client';

import { TooltipProvider } from '@hrms/ui-web';
import type { ReactNode } from 'react';
import { ServicesBridge } from './ServicesBridge';
import { ThemeProvider } from './ThemeProvider';
import { ToastProvider } from './ToastProvider';

/**
 * Every client-side provider, composed once in the root layout.
 *
 * Order (outermost first): theme → tooltips → services bridge (query client → services +
 * session → services gate) → children, with the toaster mounted once next to them.
 */
export function RootProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <ServicesBridge>{children}</ServicesBridge>
        <ToastProvider />
      </TooltipProvider>
    </ThemeProvider>
  );
}
