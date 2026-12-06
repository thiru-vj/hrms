import { DATA_MODES, PERSONA_KEYS, permissionsFor } from '@hrms/domain';
import type { PersonaKey } from '@hrms/domain';
import { expect, it } from 'vitest';
import { defineSuite } from './define';
import type { ConformanceSuite } from './define';

/**
 * Session lifecycle every adapter must honour: anonymous → signed in (with permissions that
 * match the role matrix) → signed out.
 */
export function sessionConformance(
  personas: readonly PersonaKey[] = PERSONA_KEYS,
): ConformanceSuite {
  return defineSuite('session', (harness) => {
    it('reports its data mode', () => {
      expect(DATA_MODES).toContain(harness.services().system.getDataMode());
    });

    it('has no session before sign-in', async () => {
      await expect(harness.services().auth.getSession()).resolves.toBeNull();
    });

    for (const persona of personas) {
      it(`signs in as ${persona} with matrix permissions`, async () => {
        await harness.signIn(persona);
        const services = harness.services();
        const me = await services.me.get();
        expect(me.roles.length).toBeGreaterThan(0);
        expect([...me.permissions].sort()).toEqual([...permissionsFor(me.roles)].sort());
        const session = await services.auth.getSession();
        expect(session?.user.id).toBe(me.id);
        expect(session?.mode).toBe(services.system.getDataMode());
      });
    }

    it('logout ends the session and is idempotent', async () => {
      const first = personas[0];
      if (first === undefined) return;
      await harness.signIn(first);
      const { auth } = harness.services();
      await auth.logout();
      await auth.logout();
      await expect(auth.getSession()).resolves.toBeNull();
    });
  });
}
