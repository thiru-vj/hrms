'use client';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  cn,
} from '@hrms/ui-web';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';
import { useBreadcrumbOverrides } from './breadcrumb-context';
import { buildBreadcrumbs } from './breadcrumb-trail';

export { BreadcrumbProvider, useBreadcrumbLabel } from './breadcrumb-context';

/** Breadcrumb trail derived from the pathname, labelled from `navigation.ts`. */
export function Breadcrumbs({ className }: { className?: string }) {
  const pathname = usePathname();
  const overrides = useBreadcrumbOverrides();
  const crumbs = buildBreadcrumbs(pathname, overrides);

  if (crumbs.length === 0) return null;

  return (
    <Breadcrumb className={cn('min-w-0', className)}>
      <BreadcrumbList className="flex-nowrap text-sm">
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb.href}>
            {index > 0 ? <BreadcrumbSeparator /> : null}
            <BreadcrumbItem className="min-w-0">
              {crumb.isCurrent ? (
                <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
              ) : crumb.isLink ? (
                <BreadcrumbLink asChild className="truncate">
                  <Link href={crumb.href}>{crumb.label}</Link>
                </BreadcrumbLink>
              ) : (
                <span className="truncate">{crumb.label}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
