'use client';

import { useCan, useCurrentUser } from '@hrms/app-core';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@hrms/ui-web';
import { LayoutDashboard } from 'lucide-react';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { EmptyState, PageHeader } from '@/shared/components';
import {
  DASHBOARD_KINDS,
  DASHBOARD_LABEL,
  DASHBOARD_PERMISSION,
  type DashboardView,
} from '../lib/dashboard-format';
import { AdminDashboard } from './AdminDashboard';
import { ManagerDashboard } from './ManagerDashboard';
import { StaffDashboard } from './StaffDashboard';

const DESCRIPTION: Record<DashboardView, string> = {
  admin: 'Headcount, attendance and leave across the organization.',
  manager: 'Your team today, what is waiting for you, and who is away.',
  staff: 'Your day, your month and your leave at a glance.',
};

const VIEWS: Record<DashboardView, () => React.JSX.Element> = {
  admin: AdminDashboard,
  manager: ManagerDashboard,
  staff: StaffDashboard,
};

function isView(value: string | null): value is DashboardView {
  return (DASHBOARD_KINDS as readonly (string | null)[]).includes(value);
}

/**
 * `/dashboard`: the dashboard for the session's highest role (admin → manager → staff).
 * Users who may see several get tabs; the choice lives in `?view=` (the default is omitted).
 * The staff dashboard needs a linked employee profile.
 */
export function DashboardPage() {
  const can = useCan();
  const user = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const available = DASHBOARD_KINDS.filter(
    (kind) => can(DASHBOARD_PERMISSION[kind]) && (kind !== 'staff' || user?.employee != null),
  );
  const fallback = available[0];
  const requested = searchParams.get('view');
  const view = isView(requested) && available.includes(requested) ? requested : fallback;
  const firstName = user?.employee?.firstName ?? user?.displayName;

  if (view === undefined) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" />
        <EmptyState
          icon={LayoutDashboard}
          title="No dashboard for this account"
          description="Your account has no employee profile or team to summarize."
          bordered
        />
      </div>
    );
  }

  const switchView = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === fallback) params.delete('view');
    else params.set('view', next);
    const search = params.toString();
    router.replace((search ? `${pathname}?${search}` : pathname) as Route, { scroll: false });
  };

  const header = (
    <PageHeader
      title={firstName ? `Welcome back, ${firstName}` : 'Dashboard'}
      description={DESCRIPTION[view]}
    />
  );

  if (available.length < 2) {
    const View = VIEWS[view];
    return (
      <div className="space-y-6">
        {header}
        <View />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <Tabs value={view} onValueChange={switchView}>
        <TabsList aria-label="Dashboards">
          {available.map((kind) => (
            <TabsTrigger key={kind} value={kind}>
              {DASHBOARD_LABEL[kind]}
            </TabsTrigger>
          ))}
        </TabsList>
        {available.map((kind) => {
          const View = VIEWS[kind];
          return (
            <TabsContent key={kind} value={kind} className="mt-6">
              {kind === view ? <View /> : null}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
