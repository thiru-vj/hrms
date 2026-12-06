import type { MeService, UpdateProfileInput } from '@hrms/data-access';
import { SELF_EDITABLE_EMPLOYEE_FIELDS } from '@hrms/domain';
import type { Address, EmergencyContact, Session } from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { toCurrentUser, toEmployee } from '../engine/views';

/** Same policy as `@hrms/validation` `passwordSchema` (doc 06): 12–128 characters. */
export const DEMO_PASSWORD_MIN_LENGTH = 12;
export const DEMO_PASSWORD_MAX_LENGTH = 128;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;
const COUNTRY_RE = /^[A-Z]{2}$/;

/** Keys a profile update may carry: the allow-list plus the concurrency token. */
const ALLOWED_INPUT_KEYS = new Set<string>([...SELF_EDITABLE_EMPLOYEE_FIELDS, 'version']);

function isBlank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim() === '';
}

function checkAddress(address: Address | null): void {
  if (address === null) return;
  if (isBlank(address.line1)) throw mockErrors.validation('address.line1', 'Enter the street.');
  if (isBlank(address.city)) throw mockErrors.validation('address.city', 'Enter the city.');
  if (typeof address.countryCode !== 'string' || !COUNTRY_RE.test(address.countryCode)) {
    throw mockErrors.validation(
      'address.countryCode',
      'Use a two-letter country code (e.g. IN, US).',
    );
  }
}

function checkEmergencyContact(contact: EmergencyContact | null): void {
  if (contact === null) return;
  if (isBlank(contact.name)) throw mockErrors.validation('emergencyContact.name', 'Enter a name.');
  if (isBlank(contact.relationship)) {
    throw mockErrors.validation('emergencyContact.relationship', 'Enter the relationship.');
  }
  if (typeof contact.phone !== 'string' || !PHONE_RE.test(contact.phone)) {
    throw mockErrors.validation('emergencyContact.phone', 'Enter a valid phone number.');
  }
}

/**
 * `me` in demo mode (B08 `get`, B12 profile and security). Identity always comes from the
 * session, never from arguments.
 *
 * Demo accounts have no stored password, so `changePassword` checks the policy (length,
 * different from the current one) and records the change, but any non-empty current
 * password is accepted.
 */
export function createMeService(ctx: MockContext): MeService {
  const ownRow = (): EmployeeRow => {
    const actor = ctx.requirePermission('employee:read:self');
    if (!actor.employee) throw mockErrors.notFound({ reason: 'no linked employee' });
    return actor.employee;
  };

  return {
    get() {
      const actor = ctx.requireActor();
      return Promise.resolve(toCurrentUser(actor.user, actor.employee, ctx.db.data));
    },

    getProfile() {
      return Promise.resolve(toEmployee(ownRow(), ctx.db.data));
    },

    updateProfile(input: UpdateProfileInput) {
      ctx.requirePermission('employee:update:self');
      const before = ownRow();
      // The allow-list is enforced here, not only in the form: anything else is rejected.
      for (const key of Object.keys(input)) {
        if (!ALLOWED_INPUT_KEYS.has(key)) {
          throw mockErrors.validation(key, 'This field cannot be changed from your profile.');
        }
      }
      const phone = input.phone ?? null;
      const personalEmail = input.personalEmail?.trim().toLowerCase() ?? null;
      const address = input.address ?? null;
      const emergencyContact = input.emergencyContact ?? null;
      if (phone !== null && !PHONE_RE.test(phone)) {
        throw mockErrors.validation('phone', 'Enter a valid phone number.');
      }
      if (personalEmail !== null && !EMAIL_RE.test(personalEmail)) {
        throw mockErrors.validation('personalEmail', 'Enter a valid email address.');
      }
      checkAddress(address);
      checkEmergencyContact(emergencyContact);

      return Promise.resolve(
        ctx.transaction(() => {
          const after = ctx.db.update(
            'employees',
            before.id,
            { phone, personalEmail, address, emergencyContact },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'PROFILE_UPDATED',
            entityType: 'EMPLOYEE',
            entityId: after.id,
            entityLabel: `${after.employeeCode} · ${after.fullName}`,
            before,
            after,
          });
          return toEmployee(after, ctx.db.data);
        }),
      );
    },

    changePassword(input) {
      const actor = ctx.requireActor();
      const { currentPassword, newPassword } = input;
      if (isBlank(currentPassword)) {
        throw mockErrors.validation('currentPassword', 'Enter your current password.');
      }
      if (typeof newPassword !== 'string' || newPassword.length < DEMO_PASSWORD_MIN_LENGTH) {
        throw mockErrors.validation(
          'newPassword',
          `Use at least ${DEMO_PASSWORD_MIN_LENGTH} characters.`,
        );
      }
      if (newPassword.length > DEMO_PASSWORD_MAX_LENGTH) {
        throw mockErrors.validation(
          'newPassword',
          `Use at most ${DEMO_PASSWORD_MAX_LENGTH} characters.`,
        );
      }
      if (newPassword === currentPassword) {
        throw mockErrors.validation(
          'newPassword',
          'Choose a password different from the current one.',
        );
      }
      ctx.transaction(() => {
        ctx.audit({
          action: 'PASSWORD_CHANGED',
          entityType: 'USER',
          entityId: actor.user.id,
          entityLabel: actor.user.displayName,
        });
        ctx.notify([actor.user.id], {
          type: 'PASSWORD_CHANGED',
          title: 'Password changed',
          body: 'Your password was changed. If this was not you, contact your administrator.',
        });
      });
      return Promise.resolve();
    },

    listSessions() {
      const actor = ctx.requireActor();
      const now = ctx.clock.nowIso();
      const sessions: Session[] = ctx.db
        .query(
          'sessions',
          (s) => s.userId === actor.user.id && s.revokedAt === null && s.expiresAt > now,
        )
        .map(({ userId: _userId, revokedAt: _revokedAt, ...row }) => ({
          ...row,
          current: row.id === actor.sessionId,
        }))
        .sort((a, b) =>
          a.current === b.current ? b.lastUsedAt.localeCompare(a.lastUsedAt) : a.current ? -1 : 1,
        );
      return Promise.resolve(sessions);
    },

    revokeSession(id) {
      const actor = ctx.requireActor();
      const row = ctx.db.findById('sessions', id);
      // Someone else's session (or an unknown id) is not found, never forbidden.
      if (row?.userId !== actor.user.id || row.revokedAt !== null) throw mockErrors.notFound();
      if (row.id === actor.sessionId) {
        throw mockErrors.validation('sessionId', 'Use Log out to end the session you are using.');
      }
      ctx.transaction(() => {
        ctx.db.update('sessions', row.id, { revokedAt: ctx.clock.nowIso() });
        ctx.audit({ action: 'SESSION_REVOKED', entityType: 'SESSION', entityId: row.id });
      });
      return Promise.resolve();
    },
  };
}
