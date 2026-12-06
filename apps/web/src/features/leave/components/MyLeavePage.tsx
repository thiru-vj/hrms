'use client';

import { Can } from '@hrms/app-core';
import { Button } from '@hrms/ui-web';
import { CalendarPlus, CalendarRange } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '@/shared/components';
import { routes } from '@/lib/routes';
import { ApplyLeaveDrawer } from './ApplyLeaveDrawer';
import { LeaveBalanceCards } from './LeaveBalanceCards';
import { MyLeaveRequests } from './MyLeaveRequests';

/** `/leave`: balances, apply (drawer with live preview), my requests (B20). */
export function MyLeavePage() {
  const [applying, setApplying] = useState(false);
  return (
    <div className="space-y-8">
      <PageHeader
        title="My leave"
        description="Balances, apply for leave and track your requests."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={routes.leave.calendar}>
                <CalendarRange aria-hidden />
                Calendar
              </Link>
            </Button>
            <Can permission="leave:apply">
              <Button
                onClick={() => {
                  setApplying(true);
                }}
              >
                <CalendarPlus aria-hidden />
                Apply for leave
              </Button>
            </Can>
          </>
        }
      />
      <LeaveBalanceCards />
      <MyLeaveRequests
        onApply={() => {
          setApplying(true);
        }}
      />
      <Can permission="leave:apply">
        <ApplyLeaveDrawer open={applying} onOpenChange={setApplying} />
      </Can>
    </div>
  );
}
