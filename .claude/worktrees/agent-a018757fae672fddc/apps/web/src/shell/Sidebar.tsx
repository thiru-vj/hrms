'use client';

import {
  IconButton,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from '@hrms/ui-web';
import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { routes } from '@/lib/routes';
import { BrandMark } from './BrandMark';
import type { NavItem, NavSection } from './navigation';
import { useSidebarCollapsed } from './sidebar-state';

/**
 * Id of the item the pathname belongs to: the longest matching href, so that
 * `/attendance/team` highlights "Team attendance" and not also "My attendance".
 */
export function findActiveNavId(sections: readonly NavSection[], pathname: string): string | null {
  let active: NavItem | null = null;
  for (const item of sections.flatMap((section) => section.items)) {
    const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (matches && (active === null || item.href.length > active.href.length)) active = item;
  }
  return active?.id ?? null;
}

interface SidebarNavProps {
  sections: readonly NavSection[];
  /** Icon rail: labels and group names become screen-reader only, with tooltips. */
  collapsed?: boolean;
  /** Called when a link is followed (closes the mobile sheet). */
  onNavigate?: () => void;
  className?: string;
}

/** Grouped navigation list, shared by the desktop sidebar and the mobile sheet. */
export function SidebarNav({
  sections,
  collapsed = false,
  onNavigate,
  className,
}: SidebarNavProps) {
  const pathname = usePathname();
  const activeId = findActiveNavId(sections, pathname);

  return (
    <nav aria-label="Main" className={cn('flex flex-col gap-5', className)}>
      {sections.map(({ group, items }) => (
        <div key={group} role="group" aria-labelledby={`nav-group-${group}`} className="space-y-1">
          <p
            id={`nav-group-${group}`}
            className={cn(
              'text-muted-foreground px-2 text-xs font-medium tracking-wide uppercase',
              collapsed && 'sr-only',
            )}
          >
            {group}
          </p>
          <ul className="space-y-0.5">
            {items.map((item) => {
              const active = item.id === activeId;
              const Icon = item.icon;
              const link = (
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  data-active={active}
                  {...(onNavigate !== undefined && { onClick: onNavigate })}
                  className={cn(
                    'focus-visible:ring-ring focus-visible:ring-offset-surface flex h-9 items-center gap-3 rounded-md px-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
                    active
                      ? 'bg-primary-soft text-primary font-medium'
                      : 'text-muted-foreground hover:bg-elevated hover:text-foreground',
                    collapsed && 'justify-center px-0',
                  )}
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  <span className={cn('truncate', collapsed && 'sr-only')}>{item.label}</span>
                </Link>
              );
              return (
                <li key={item.id}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Desktop sidebar (`lg` and up): full width or an icon rail, persisted in localStorage.
 * Below `lg` it is hidden and `MobileSidebar` (a sheet) takes over.
 */
export function Sidebar({ sections }: { sections: readonly NavSection[] }) {
  const { collapsed } = useSidebarCollapsed();

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        'border-border bg-surface sticky top-0 hidden h-dvh shrink-0 flex-col border-r transition-[width] duration-(--duration-sheet) ease-out lg:flex',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <div
        className={cn('flex h-14 shrink-0 items-center px-4', collapsed && 'justify-center px-0')}
      >
        <Link
          href={routes.dashboard}
          className="focus-visible:ring-ring focus-visible:ring-offset-surface rounded-md focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <BrandMark showName={!collapsed} />
        </Link>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <SidebarNav sections={sections} collapsed={collapsed} className="p-3" />
      </ScrollArea>
    </aside>
  );
}

interface MobileSidebarProps {
  sections: readonly NavSection[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The navigation in a left sheet, below `lg`. */
export function MobileSidebar({ sections, open, onOpenChange }: MobileSidebarProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-72 gap-0 p-0" aria-describedby={undefined}>
        <SheetHeader className="h-14 justify-center px-4 py-0">
          <SheetTitle>
            <BrandMark />
          </SheetTitle>
        </SheetHeader>
        <ScrollArea className="min-h-0 flex-1">
          <SidebarNav
            sections={sections}
            onNavigate={() => {
              onOpenChange(false);
            }}
            className="p-3"
          />
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Topbar control for the sidebar: below `lg` it opens the mobile sheet, from `lg` up it
 * collapses / expands the desktop sidebar (the choice is persisted).
 */
export function SidebarToggle({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { collapsed, toggle } = useSidebarCollapsed();

  return (
    <>
      <IconButton aria-label="Open navigation" className="lg:hidden" onClick={onOpenMobile}>
        <Menu aria-hidden />
      </IconButton>
      <IconButton
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="hidden lg:inline-flex"
        onClick={toggle}
      >
        {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
      </IconButton>
    </>
  );
}
