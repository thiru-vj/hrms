import type { HrmsServices, UpdateProfileInput } from '@hrms/data-access';
import { createMemoryStorage } from '@hrms/data-access';
import type { SessionId } from '@hrms/domain';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_IDS, createTestMockAdapter } from '../testing';
import type { TestMockAdapter } from '../testing';

let adapter: TestMockAdapter;
let services: HrmsServices;

beforeEach(async () => {
  adapter = await createTestMockAdapter();
  services = adapter.services;
});

afterEach(() => {
  adapter.dispose();
});

async function rejection(promise: Promise<unknown>): Promise<Record<string, unknown>> {
  try {
    await promise;
  } catch (error) {
    return error as Record<string, unknown>;
  }
  throw new Error('expected the call to reject');
}

const PROFILE: Omit<UpdateProfileInput, 'version'> = {
  phone: '+91 98765 43210',
  personalEmail: 'jordan@example.com',
  address: {
    line1: '12 MG Road',
    line2: null,
    city: 'Bengaluru',
    state: 'KA',
    postalCode: '560001',
    countryCode: 'IN',
  },
  emergencyContact: { name: 'Pat Lee', relationship: 'Parent', phone: '+91 91234 56789' },
};

describe('me profile', () => {
  it('returns the signed-in employee', async () => {
    await services.auth.loginAsPersona('staff');
    const profile = await services.me.getProfile();
    expect(profile).toMatchObject({ id: FIXTURE_IDS.employees.staff, fullName: 'Jordan Lee' });
  });

  it('updates the allow-listed fields, audits, and the change survives a reload', async () => {
    const storage = createMemoryStorage();
    const first = await createTestMockAdapter({ storage });
    await first.services.auth.loginAsPersona('staff');
    const before = await first.services.me.getProfile();
    const after = await first.services.me.updateProfile({ ...PROFILE, version: before.version });
    expect(after).toMatchObject({ ...PROFILE, version: before.version + 1 });
    expect(first.db.data.auditLogs.at(-1)).toMatchObject({
      action: 'PROFILE_UPDATED',
      entityId: FIXTURE_IDS.employees.staff,
    });
    first.dispose();

    const reloaded = await createTestMockAdapter({ storage });
    expect(await reloaded.services.me.getProfile()).toMatchObject(PROFILE);
    reloaded.dispose();
  });

  it('rejects any field outside the allow-list', async () => {
    await services.auth.loginAsPersona('staff');
    const { version } = await services.me.getProfile();
    for (const field of ['workEmail', 'firstName', 'department', 'roles', 'employmentStatus']) {
      const input = { ...PROFILE, version, [field]: 'x' };
      expect(await rejection(services.me.updateProfile(input))).toMatchObject({
        kind: 'validation',
        fieldErrors: [{ field }],
      });
    }
    expect((await services.me.getProfile()).version).toBe(version);
  });

  it('validates values and the version', async () => {
    await services.auth.loginAsPersona('staff');
    const { version } = await services.me.getProfile();
    expect(
      await rejection(services.me.updateProfile({ ...PROFILE, phone: 'abc', version })),
    ).toMatchObject({ fieldErrors: [{ field: 'phone' }] });
    expect(
      await rejection(
        services.me.updateProfile({
          ...PROFILE,
          emergencyContact: { name: 'A', relationship: 'B', phone: 'x' },
          version,
        }),
      ),
    ).toMatchObject({ fieldErrors: [{ field: 'emergencyContact.phone' }] });
    expect(
      await rejection(services.me.updateProfile({ ...PROFILE, version: version + 5 })),
    ).toMatchObject({ code: 'VERSION_CONFLICT' });
  });

  it('signed out is unauthenticated', async () => {
    expect(await rejection(services.me.getProfile())).toMatchObject({ kind: 'unauthenticated' });
  });
});

describe('me security', () => {
  beforeEach(async () => {
    await services.auth.loginAsPersona('manager');
  });

  it('change password validates the policy, audits (masked) and notifies', async () => {
    expect(
      await rejection(
        services.me.changePassword({ currentPassword: '', newPassword: 'x'.repeat(12) }),
      ),
    ).toMatchObject({ fieldErrors: [{ field: 'currentPassword' }] });
    expect(
      await rejection(services.me.changePassword({ currentPassword: 'old', newPassword: 'short' })),
    ).toMatchObject({ fieldErrors: [{ field: 'newPassword' }] });
    expect(
      await rejection(
        services.me.changePassword({
          currentPassword: 'same-password-123',
          newPassword: 'same-password-123',
        }),
      ),
    ).toMatchObject({ fieldErrors: [{ field: 'newPassword' }] });

    await services.me.changePassword({
      currentPassword: 'old-password',
      newPassword: 'a-much-longer-passphrase',
    });
    const audit = adapter.db.data.auditLogs.at(-1);
    expect(audit).toMatchObject({ action: 'PASSWORD_CHANGED', entityType: 'USER' });
    expect(JSON.stringify(audit)).not.toContain('a-much-longer-passphrase');
    expect(adapter.db.data.notifications.at(-1)).toMatchObject({
      type: 'PASSWORD_CHANGED',
      recipientUserId: 'usr-sam-patel',
    });
  });

  it('lists the current device first and revokes other own sessions only', async () => {
    const sessions = await services.me.listSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ current: true, clientType: 'WEB' });
    expect(sessions[0]).not.toHaveProperty('userId');

    // Another device of the same user.
    adapter.db.insert('sessions', {
      ...adapter.db.data.sessions.at(-1)!,
      id: 'ses-other' as SessionId,
      current: undefined,
    } as never);
    expect(await services.me.listSessions()).toHaveLength(2);
    await services.me.revokeSession('ses-other' as SessionId);
    expect(await services.me.listSessions()).toHaveLength(1);
    expect(adapter.db.data.auditLogs.at(-1)?.action).toBe('SESSION_REVOKED');

    // The current session can't be revoked here; unknown / foreign ids are not found.
    expect(await rejection(services.me.revokeSession(sessions[0]!.id))).toMatchObject({
      kind: 'validation',
    });
    expect(await rejection(services.me.revokeSession('ses-nope' as SessionId))).toMatchObject({
      kind: 'not_found',
    });
  });
});
