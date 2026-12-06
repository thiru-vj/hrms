'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Tailwind's default breakpoints, as media queries. */
export const BREAKPOINTS = {
  sm: '(min-width: 40rem)',
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  xl: '(min-width: 80rem)',
} as const;

/**
 * `true` while the media query matches. Returns `serverValue` (default `false`) during SSR
 * and hydration, so prefer CSS (`md:` classes) for layout and use this for behaviour only.
 *
 * @example const isDesktop = useMediaQuery(BREAKPOINTS.lg);
 */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => {
        list.removeEventListener('change', onChange);
      };
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}
