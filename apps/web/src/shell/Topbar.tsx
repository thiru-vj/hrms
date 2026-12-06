'use client';

import { Separator } from '@hrms/ui-web';
import type { DataMode } from '@hrms/app-core';
import { NotificationBell } from '@/features/notifications';
import { Breadcrumbs } from './Breadcrumbs';
import { CommandPalette } from './CommandPalette';
import { ModeBadge } from './ModeBadge';
import type { NavSection } from './navigation';
import { SidebarToggle } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';
import type { UserMenuUser } from './UserMenu';

export interface TopbarProps {
  sections: readonly NavSection[];
  mode: DataMode;
  user: UserMenuUser;
  onOpenMobileNav: () => void;
}

/** Sticky top bar: sidebar toggle, breadcrumbs, search, mode, theme, notifications, account. */
export function Topbar({ sections, mode, user, onOpenMobileNav }: TopbarProps) {
  return (
    <header className="border-border bg-surface sticky top-0 z-(--z-sticky) flex h-14 shrink-0 items-center gap-2 border-b px-3 lg:px-4">
      <SidebarToggle onOpenMobile={onOpenMobileNav} />
      <Separator orientation="vertical" className="mx-1 hidden h-5 sm:block" />
      <Breadcrumbs className="hidden flex-1 sm:flex" />
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <CommandPalette sections={sections} />
        <ModeBadge mode={mode} className="hidden md:inline-flex" />
        <ThemeToggle variant="menu" />
        <NotificationBell />
        <UserMenu user={user} mode={mode} className="ml-1" />
      </div>
    </header>
  );
}
