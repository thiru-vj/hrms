import { createMemoryStorage } from '@hrms/data-access';
import { permissionsFor } from '@hrms/domain';
import { DEMO_PERSONAS } from '@hrms/mock-data';
import { describe, expect, it } from 'vitest';
import { createMockServices } from './create-mock-services';

/**
 * Integration check: the engine boots from the REAL generator (`@hrms/mock-data`), the
 * path the web app uses on first demo login. Other tests use the small local fixture.
 */
describe('mock adapter on the generated demo dataset', () => {
  it('seeds, logs in as every persona, and resets', async () => {
    const storage = createMemoryStorage();
    const services = await createMockServices({ storage });

    const personas = await services.auth.listPersonas();
    expect(personas.map((p) => p.key).sort()).toEqual(DEMO_PERSONAS.map((p) => p.key).sort());

    for (const persona of DEMO_PERSONAS) {
      const session = await services.auth.loginAsPersona(persona.key);
      expect(session.user.id).toBe(persona.userId);

      const me = await services.me.get();
      expect(me.id).toBe(persona.userId);
      expect([...me.permissions].sort()).toEqual([...permissionsFor(me.roles)].sort());

      await services.auth.logout();
    }

    await services.auth.loginAsPersona('staff');
    await services.system.resetDemoData();
    expect((await services.auth.getSession())?.user.id).toBe(
      DEMO_PERSONAS.find((p) => p.key === 'staff')?.userId,
    );
  }, 20_000);
});
