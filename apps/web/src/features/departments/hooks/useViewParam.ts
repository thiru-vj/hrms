'use client';

import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/**
 * A display option kept in the URL (e.g. `?view=tree`) next to the list state, so it
 * survives reloads and shares with the link. The first option is the default and is
 * left out of the URL. Other parameters are preserved.
 */
export function useViewParam<const V extends string>(
  options: readonly [V, ...V[]],
  param = 'view',
): [V, (next: V) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = searchParams.get(param);
  const value = options.find((option) => option === raw) ?? options[0];
  const search = searchParams.toString();

  const setValue = useCallback(
    (next: V) => {
      const params = new URLSearchParams(search);
      if (next === options[0]) params.delete(param);
      else params.set(param, next);
      const qs = params.toString();
      router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
    },
    [options, param, pathname, router, search],
  );

  return [value, setValue];
}
