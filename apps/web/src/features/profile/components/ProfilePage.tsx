'use client';

import { useMyProfile } from '@hrms/app-core';
import type { Employee } from '@hrms/domain';
import { formatDate } from '@hrms/shared-utils';
import { Badge, Tabs, TabsContent, TabsList, TabsTrigger } from '@hrms/ui-web';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  DetailCard,
  DetailItem,
  EMPLOYMENT_TYPE_LABEL,
  EmployeeIdentity,
  EmploymentStatusBadge,
  GENDER_LABEL,
  formatAddress,
} from '@/features/employees';
import { roleLabel, roleTone } from '@/lib/roles';
import { LoadingState, PageHeader, QueryBoundary } from '@/shared/components';
import { ProfileEditForm } from './ProfileEditForm';
import { SecurityPanel } from './SecurityPanel';

export const PROFILE_TABS = ['overview', 'edit', 'security'] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

const TAB_LABEL: Record<ProfileTab, string> = {
  overview: 'Overview',
  edit: 'Edit details',
  security: 'Security',
};

const date = (value: string | null) => (value ? formatDate(value, { style: 'medium' }) : null);

function ProfileOverview({ profile }: { profile: Employee }) {
  const contact = profile.emergencyContact;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DetailCard title="Contact">
        <DetailItem label="Work email">{profile.workEmail}</DetailItem>
        <DetailItem label="Personal email">{profile.personalEmail}</DetailItem>
        <DetailItem label="Phone">{profile.phone}</DetailItem>
        <DetailItem label="Address">
          {profile.address ? (
            <span className="whitespace-pre-line">{formatAddress(profile.address)}</span>
          ) : null}
        </DetailItem>
        <DetailItem label="Emergency contact">
          {contact ? `${contact.name} (${contact.relationship}) · ${contact.phone}` : null}
        </DetailItem>
      </DetailCard>
      <DetailCard title="Job">
        <DetailItem label="Department">{profile.department?.name}</DetailItem>
        <DetailItem label="Designation">{profile.designation?.title}</DetailItem>
        <DetailItem label="Manager">{profile.manager?.fullName}</DetailItem>
        <DetailItem label="Employment type">
          {EMPLOYMENT_TYPE_LABEL[profile.employmentType]}
        </DetailItem>
        <DetailItem label="Date of joining">{date(profile.dateOfJoining)}</DetailItem>
        <DetailItem label="Time zone">{profile.effectiveTimeZone}</DetailItem>
        <DetailItem label="Date of birth">{date(profile.dateOfBirth)}</DetailItem>
        <DetailItem label="Gender">
          {profile.gender ? GENDER_LABEL[profile.gender] : null}
        </DetailItem>
        <DetailItem label="Roles">
          <span className="flex flex-wrap gap-1">
            {profile.roles.map((role) => (
              <Badge key={role} tone={roleTone(role)}>
                {roleLabel(role)}
              </Badge>
            ))}
          </span>
        </DetailItem>
      </DetailCard>
    </div>
  );
}

function Profile({ profile }: { profile: Employee }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = searchParams.get('tab');
  const tab: ProfileTab = PROFILE_TABS.includes(raw as ProfileTab)
    ? (raw as ProfileTab)
    : 'overview';

  function selectTab(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    const qs = params.toString();
    router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <EmployeeIdentity employee={profile} link={false} size="lg" />
        <EmploymentStatusBadge status={profile.employmentStatus} />
      </div>
      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList>
          {PROFILE_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {TAB_LABEL[value]}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="pt-4">
          <ProfileOverview profile={profile} />
        </TabsContent>
        <TabsContent value="edit" className="pt-4">
          <ProfileEditForm
            profile={profile}
            onSaved={() => {
              selectTab('overview');
            }}
          />
        </TabsContent>
        <TabsContent value="security" className="pt-4">
          <SecurityPanel timeZone={profile.effectiveTimeZone} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** `/profile`: my details (Overview), the self-service form (Edit) and Security. */
export function ProfilePage() {
  const query = useMyProfile();
  return (
    <div className="space-y-6">
      <PageHeader
        title="My profile"
        description="Your details, contact information and security."
      />
      <QueryBoundary
        query={query}
        loading={<LoadingState label="Loading your profile" lines={6} />}
      >
        {(profile) => <Profile profile={profile} />}
      </QueryBoundary>
    </div>
  );
}
