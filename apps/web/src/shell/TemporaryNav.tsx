'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { devNavigation, groupNavigation, navigation } from './navigation';

const items =
  process.env.NODE_ENV === 'development' ? [...navigation, ...devNavigation] : navigation;
const sections = groupNavigation(items);

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/**
 * TEMP: unfiltered sidebar nav so every placeholder route is reachable.
 * TODO(post-merge): replaced by `Sidebar.tsx` in the AppShell (collapsible, sheet on
 * mobile, built with @hrms/ui-web) and filtered by permission in B09/B10.
 */
export function TemporaryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="space-y-5">
      {sections.map(({ group, items: groupItems }) => (
        <div key={group} className="space-y-1">
          <p className="text-muted-foreground px-2 text-xs font-medium tracking-wide uppercase">
            {group}
          </p>
          <ul className="space-y-0.5">
            {groupItems.map(({ id, label, href, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={id}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={`focus-visible:ring-ring flex items-center gap-2 rounded-md px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:outline-none ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:bg-elevated'
                    }`}
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
