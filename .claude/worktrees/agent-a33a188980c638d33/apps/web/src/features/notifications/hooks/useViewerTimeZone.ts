'use client';

import { useCurrentUser } from '@hrms/app-core';

/** The signed-in user's zone (profile), else the browser's: for showing instants. */
export function useViewerTimeZone(): string {
  const zone = useCurrentUser()?.timeZone;
  return zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
