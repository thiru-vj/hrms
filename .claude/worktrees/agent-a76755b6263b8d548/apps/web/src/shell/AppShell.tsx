'use client';

import { useCan, useCurrentUser, useDataMode } from '@hrms/app-core';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { appConfig } from '@/config/app.config';
import { primaryRole, roleLabel } from '@/lib/roles';
import { BreadcrumbProvider } from './breadcrumb-context';
import { DemoModeBanner } from './DemoModeBanner';
import { devNavigation, groupNavigation, navigation } from './navigation';
import type { NavItem } from './navigation';
import { MobileSidebar, Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import type { UserMenuUser } from './UserMenu';

const navItems: readonly NavItem[] =
  process.env.NODE_ENV === 'development' ? [...navigation, ...devNavigation] : navigation;

/**
 * Workspace chrome (doc 08 §1): skip link, collapsible sidebar (a sheet below `lg`),
 * demo banner, sticky topbar and the content area (max 1440px). Rendered inside the
 * AuthGuard, so a session exists; the sidebar shows only what the user may open.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const can = useCan();
  const mode = useDataMode();
  const currentUser = useCurrentUser();

  const sections = useMemo(
    () =>
      groupNavigation(
        navItems,
        (item) => item.requiredPermission === null || can(item.requiredPermission),
      ),
    [can],
  );

  const user = useMemo<UserMenuUser>(() => {
    if (!currentUser) return { name: 'Signed out' };
    const role = primaryRole(currentUser.roles);
    return {
      name: currentUser.displayName,
      detail: currentUser.email,
      ...(role ? { role: roleLabel(role) } : {}),
      ...(currentUser.avatarUrl ? { avatarUrl: currentUser.avatarUrl } : {}),
    };
  }, [currentUser]);

  return (
    <BreadcrumbProvider>
      <a
        href="#main-content"
        className="bg-primary text-primary-foreground focus-visible:ring-ring sr-only z-(--z-toast) rounded-md px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar sections={sections} />
        <MobileSidebar sections={sections} open={mobileNavOpen} onOpenChange={setMobileNavOpen} />
        <div className="flex min-w-0 flex-1 flex-col">
          <DemoModeBanner mode={mode} />
          <Topbar
            sections={sections}
            mode={mode}
            user={user}
            onOpenMobileNav={() => {
              setMobileNavOpen(true);
            }}
          />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8"
            style={{ maxWidth: appConfig.contentMaxWidth }}
          >
            {children}
          </main>
        </div>
      </div>
    </BreadcrumbProvider>
  );
}
