'use client';

import { useCurrentUser } from '@hrms/app-core';
import { instantToZonedDate } from '@hrms/shared-utils';
import { useMemo } from 'react';

/** The signed-in user's zone (falls back to the browser's) and today's date in it. */
export function useViewerClock(): { timeZone: string; today: string } {
  const user = useCurrentUser();
  const timeZone = user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return useMemo(() => ({ timeZone, today: instantToZonedDate(new Date(), timeZone) }), [timeZone]);
}
