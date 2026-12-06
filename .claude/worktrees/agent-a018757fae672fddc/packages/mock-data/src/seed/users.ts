import { ClientType, EmploymentStatus, UserStatus, asSessionId } from '@hrms/domain';
import type { IsoDate, User } from '@hrms/domain';
import { addMinutes } from '@hrms/shared-utils';
import type { EmployeeRow, SessionRow } from '../dataset';
import { DEMO_PERSONAS, DEMO_ORGANIZATION_ID } from '../personas';
import type { SeedContext } from './context';
import { shortId } from './refs';

export const WEB_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
export const MOBILE_USER_AGENT = 'LumenHR/1.4 (Android 14; Pixel 8)';

const PERSONA_USER_IDS = new Set<string>(DEMO_PERSONAS.map((p) => p.userId));

/**
 * One login account per employee. Active and on-notice employees can sign in; people who
 * left keep a DISABLED account so their history (approvals, audit) still resolves.
 */
export function buildUsers(ctx: SeedContext, employees: readonly EmployeeRow[]): User[] {
  const rng = ctx.rng('users');
  return employees.map((e) => {
    const inactive = e.employmentStatus === EmploymentStatus.INACTIVE;
    const lastLoginDay: IsoDate = inactive && e.dateOfExit ? e.dateOfExit : ctx.day(-rng.int(1, 9));
    const persona = e.userId !== null && PERSONA_USER_IDS.has(e.userId);
    return {
      id: e.userId ?? (`usr-${shortId(e.id)}` as User['id']),
      organizationId: DEMO_ORGANIZATION_ID,
      employeeId: e.id,
      email: e.workEmail,
      displayName: e.fullName,
      roles: [...e.roles],
      status: inactive ? UserStatus.DISABLED : UserStatus.ACTIVE,
      lastLoginAt: ctx.clock.at(persona ? ctx.yesterday : lastLoginDay, 9 * 60 + rng.int(0, 90)),
      version: inactive ? 2 : 1,
    };
  });
}

/** A couple of signed-in devices per persona for the profile → Security tab. */
export function buildSessions(ctx: SeedContext): SessionRow[] {
  const rng = ctx.rng('sessions');
  return DEMO_PERSONAS.flatMap((p) => {
    const webCreated = ctx.clock.at(ctx.day(-rng.int(2, 5)), 9 * 60 + rng.int(0, 60));
    const mobileCreated = ctx.clock.at(ctx.day(-rng.int(12, 25)), 19 * 60 + rng.int(0, 120));
    const key = shortId(p.userId);
    return [
      {
        id: asSessionId(`ses-${key}-web`),
        userId: p.userId,
        clientType: ClientType.WEB,
        userAgent: WEB_USER_AGENT,
        ipAddress: `10.20.${rng.int(1, 254)}.${rng.int(1, 254)}`,
        createdAt: webCreated,
        lastUsedAt: ctx.clock.at(ctx.yesterday, 17 * 60 + rng.int(0, 60)),
        expiresAt: addMinutes(webCreated, 30 * 24 * 60),
        revokedAt: null,
      },
      {
        id: asSessionId(`ses-${key}-mobile`),
        userId: p.userId,
        clientType: ClientType.MOBILE,
        userAgent: MOBILE_USER_AGENT,
        ipAddress: `10.40.${rng.int(1, 254)}.${rng.int(1, 254)}`,
        createdAt: mobileCreated,
        lastUsedAt: addMinutes(mobileCreated, rng.int(60, 6000)),
        expiresAt: addMinutes(mobileCreated, 30 * 24 * 60),
        revokedAt: null,
      },
    ];
  });
}
