import type { ClientType, DataMode } from '../enums/system';
import type { PersonaKey, Role, UserStatus } from '../enums/people';
import type { EmployeeId, IsoInstant, OrganizationId, SessionId, TimeZone, UserId } from '../ids';
import type { Permission } from '../permissions/permissions';
import type { EmployeeSummary } from './employee';
import type { Versioned } from './common';

/** A login account (`user_accounts`). Every employee who can sign in has one. */
export interface User extends Versioned {
  id: UserId;
  organizationId: OrganizationId;
  employeeId: EmployeeId | null;
  email: string;
  displayName: string;
  roles: Role[];
  status: UserStatus;
  lastLoginAt: IsoInstant | null;
}

/** `GET /me`: the signed-in user with roles and permissions (for UX only, doc 07 §5). */
export interface CurrentUser {
  id: UserId;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  roles: Role[];
  permissions: Permission[];
  organization: {
    id: OrganizationId;
    name: string;
    slug: string;
    timeZone: TimeZone;
  };
  /** The linked employee, or `null` for service users. */
  employee: EmployeeSummary | null;
  /** Zone for display and work-date derivation: employee zone, else the organization's. */
  timeZone: TimeZone;
  /** Set in demo mode when signed in as a persona. */
  personaKey: PersonaKey | null;
}

/** The result of a successful login / session restore. */
export interface AuthSession {
  mode: DataMode;
  user: CurrentUser;
  /** When the session ends unless refreshed; `null` when unknown or unbounded (demo). */
  expiresAt: IsoInstant | null;
}

/** One signed-in device (a refresh-token family), shown on /profile → Security. */
export interface Session {
  id: SessionId;
  clientType: ClientType;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: IsoInstant;
  lastUsedAt: IsoInstant;
  expiresAt: IsoInstant;
  /** The session making the request. */
  current: boolean;
}
