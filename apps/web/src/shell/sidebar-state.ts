'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** localStorage key for the desktop sidebar's collapsed (icon rail) state. */
export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'hrms.sidebar.collapsed';

const listeners = new Set<() => void>();

/** Fallback when storage is unavailable (privacy mode, blocked storage). */
let memoryValue = false;

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return memoryValue;
  }
}

function writeCollapsed(collapsed: boolean): void {
  memoryValue = collapsed;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // Not persisted; `memoryValue` keeps the toggle working for this page view.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Keep several tabs in sync.
  const onStorage = (event: StorageEvent) => {
    if (event.key === SIDEBAR_COLLAPSED_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Collapsed state of the desktop sidebar, persisted in localStorage and shared by every
 * component that reads it (the sidebar itself and the topbar toggle). The server render
 * and hydration always use "expanded"; the stored value applies right after.
 */
export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const setCollapsed = useCallback((next: boolean) => {
    writeCollapsed(next);
  }, []);
  const toggle = useCallback(() => {
    writeCollapsed(!readCollapsed());
  }, []);
  return { collapsed, setCollapsed, toggle };
}
