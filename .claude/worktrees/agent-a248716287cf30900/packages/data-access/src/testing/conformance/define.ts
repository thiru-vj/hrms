import type { PersonaKey } from '@hrms/domain';
import { beforeEach, describe } from 'vitest';
import type { HrmsServices } from '../../services';

/** What a suite gets: fresh services per test plus a way to sign in. */
export interface ConformanceHarness {
  /** The services built for the current test (rebuilt before every test). */
  services(): HrmsServices;
  /** Sign in as a persona-equivalent user (demo: persona; live: seeded test account). */
  signIn(persona: PersonaKey): Promise<void>;
}

/** A named group of `it(...)` blocks that every adapter must pass. */
export interface ConformanceSuite {
  name: string;
  define(harness: ConformanceHarness): void;
}

export interface ConformanceOptions {
  /** Default: `services.auth.loginAsPersona(persona)`. Live adapters log in with test accounts. */
  signIn?: (services: HrmsServices, persona: PersonaKey) => Promise<void>;
  /** Suites to run. Default: {@link CORE_SUITES} registered by the caller (see index). */
  suites: readonly ConformanceSuite[];
}

/** Helper for writing suites with a name. */
export function defineSuite(
  name: string,
  define: (harness: ConformanceHarness) => void,
): ConformanceSuite {
  return { name, define };
}

/**
 * Register the conformance suites for one adapter.
 *
 * `makeServices` must return an isolated instance (fresh in-memory storage for the mock
 * adapter, a freshly reset test tenant for REST) because it is called before every test.
 */
export function runConformance(
  name: string,
  makeServices: () => Promise<HrmsServices> | HrmsServices,
  options: ConformanceOptions,
): void {
  const signIn =
    options.signIn ??
    (async (services: HrmsServices, persona: PersonaKey) => {
      await services.auth.loginAsPersona(persona);
    });

  describe(`conformance: ${name}`, () => {
    let current: HrmsServices | undefined;
    beforeEach(async () => {
      current = await makeServices();
    });
    const harness: ConformanceHarness = {
      services: () => {
        if (!current) throw new Error('Conformance services are only available inside a test.');
        return current;
      },
      signIn: (persona) => signIn(harness.services(), persona),
    };
    for (const suite of options.suites) {
      describe(suite.name, () => {
        suite.define(harness);
      });
    }
  });
}
