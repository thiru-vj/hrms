'use client';

import { useEffect, useState } from 'react';

/** Default debounce for search inputs (ms). */
export const DEFAULT_DEBOUNCE_MS = 300;

/**
 * The latest `value`, updated only after it has stopped changing for `delay` ms.
 * Typical use: debounce a search box before it reaches the URL / query key.
 */
export function useDebounce<T>(value: T, delay: number = DEFAULT_DEBOUNCE_MS): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debounced;
}
