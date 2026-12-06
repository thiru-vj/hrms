'use client';

import { useCan } from '@hrms/app-core';
import type { Permission } from '@hrms/domain';
import { cn } from '@hrms/ui-web';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { routes } from '@/lib/routes';

interface SettingsTab {
  href: Route;
  label: string;
  permission: Permission;
}

/** The `/settings/*` sections; each one keeps its own route permission (see navigation.ts). */
export const SETTINGS_TABS: readonly SettingsTab[] = [
  { href: routes.settings.company, label: 'Company', permission: 'settings:manage' },
  { href: routes.settings.leaveTypes, label: 'Leave types', permission: 'leave:policy:manage' },
  {
    href: routes.settings.leavePolicies,
    label: 'Leave policies',
    permission: 'leave:policy:manage',
  },
  { href: routes.settings.schedules, label: 'Work schedules', permission: 'schedule:manage' },
];

/** Sub-navigation shared by every settings page (only the sections the user may open). */
export function SettingsNav() {
  const can = useCan();
  const pathname = usePathname();
  const tabs = SETTINGS_TABS.filter((tab) => can(tab.permission));
  if (tabs.length === 0) return null;
  return (
    <nav aria-label="Settings sections" className="border-border border-b">
      <ul className="-mb-px flex flex-wrap gap-x-1">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'focus-visible:ring-ring inline-flex h-10 items-center border-b-2 px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none',
                  active
                    ? 'border-primary text-foreground'
                    : 'text-muted-foreground hover:text-foreground border-transparent',
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** `/settings/*` layout body: the section tabs above the page. */
export function SettingsShell({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <SettingsNav />
      {children}
    </div>
  );
}
