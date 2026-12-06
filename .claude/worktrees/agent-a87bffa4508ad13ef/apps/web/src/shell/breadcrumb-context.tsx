'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface BreadcrumbContextValue {
  overrides: Readonly<Record<string, string>>;
  setOverride: (path: string, label: string | undefined) => void;
}

const BreadcrumbContext = createContext<BreadcrumbContextValue | null>(null);

const NO_OVERRIDES: Readonly<Record<string, string>> = {};

/** Holds per-path breadcrumb labels set by pages (mounted once by the AppShell). */
export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [overrides, setOverrides] = useState<Readonly<Record<string, string>>>(NO_OVERRIDES);

  const setOverride = useCallback((path: string, label: string | undefined) => {
    setOverrides((current) => {
      if (current[path] === label) return current;
      if (label !== undefined) return { ...current, [path]: label };
      return Object.fromEntries(Object.entries(current).filter(([key]) => key !== path));
    });
  }, []);

  const value = useMemo(() => ({ overrides, setOverride }), [overrides, setOverride]);
  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>;
}

/** Current label overrides (empty outside a `BreadcrumbProvider`). */
export function useBreadcrumbOverrides(): Readonly<Record<string, string>> {
  return useContext(BreadcrumbContext)?.overrides ?? NO_OVERRIDES;
}

/**
 * Replace the breadcrumb label of a detail page, e.g. the employee's name instead of
 * their id: `useBreadcrumbLabel(employee?.fullName)`. `undefined` (still loading) keeps
 * the default label. `path` defaults to the current pathname; the override is removed
 * when the calling component unmounts.
 */
export function useBreadcrumbLabel(label: string | undefined, path?: string): void {
  const setOverride = useContext(BreadcrumbContext)?.setOverride;
  const pathname = usePathname();
  const target = path ?? pathname;

  useEffect(() => {
    if (!setOverride || label === undefined) return undefined;
    setOverride(target, label);
    return () => {
      setOverride(target, undefined);
    };
  }, [setOverride, target, label]);
}
