'use client';

import type { Route } from 'next';
import { usePendingApprovalCount } from '@hrms/app-core';
import { Badge, Tabs, TabsContent, TabsList, TabsTrigger } from '@hrms/ui-web';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/shared/components';
import { ApprovalHistory } from './ApprovalHistory';
import { ApprovalQueue } from './ApprovalQueue';

type ApprovalsTab = 'pending' | 'history';

/** `/approvals`: pending queue with a review panel, and decision history (B21). */
export function ApprovalsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab: ApprovalsTab = params.get('tab') === 'history' ? 'history' : 'pending';
  const count = usePendingApprovalCount();

  return (
    <div className="space-y-6">
      <PageHeader title="Approvals" description="Pending leave approvals and decision history." />
      <Tabs
        value={tab}
        onValueChange={(next) => {
          // Each tab has its own list state; switching starts it fresh.
          router.replace((next === 'history' ? `${pathname}?tab=history` : pathname) as Route, {
            scroll: false,
          });
        }}
      >
        <TabsList aria-label="Approvals">
          <TabsTrigger value="pending">
            Pending
            {count.data !== undefined && count.data > 0 ? (
              <Badge tone="warning" aria-label={`${String(count.data)} pending`}>
                {count.data}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="pending" className="pt-4">
          {tab === 'pending' ? <ApprovalQueue /> : null}
        </TabsContent>
        <TabsContent value="history" className="pt-4">
          {tab === 'history' ? <ApprovalHistory /> : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}
