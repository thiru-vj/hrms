import type { DataMode } from '@hrms/app-core';
import { z } from 'zod';

/**
 * Public runtime configuration (docs/architecture/11-frontend-architecture.md §7).
 *
 * Every value is a NEXT_PUBLIC_* variable, so it is inlined into the client bundle at
 * build time. A bad value fails fast with a readable error instead of a broken UI.
 */

/**
 * The modes as a non-empty tuple for `z.enum` (app-core's `DATA_MODES` is a plain array).
 * The `Record` fails to compile if `DataMode` gains or loses a member.
 */
const KNOWN_DATA_MODES: Record<DataMode, true> = { demo: true, live: true };
const DATA_MODE_VALUES = Object.keys(KNOWN_DATA_MODES) as [DataMode, ...DataMode[]];

export interface LatencyRange {
  min: number;
  max: number;
}

export interface PublicEnv {
  /** Modes offered on the login page, in the configured order, without duplicates. */
  dataModes: readonly [DataMode, ...DataMode[]];
  /** Pre-selected mode; always one of `dataModes`. */
  defaultMode: DataMode;
  /** Live backend URL (no trailing slash), or `undefined` when live mode is not configured. */
  apiBaseUrl: string | undefined;
  /** Backend profile used by `@hrms/adapter-rest`. */
  apiProfile: string;
  /** Simulated latency range for the mock adapter, in milliseconds. */
  demoLatencyMs: LatencyRange;
}

/** Raw input: the exact `process.env` keys, all optional strings. */
export interface RawPublicEnv {
  NEXT_PUBLIC_DATA_MODES?: string | undefined;
  NEXT_PUBLIC_DEFAULT_MODE?: string | undefined;
  NEXT_PUBLIC_API_BASE_URL?: string | undefined;
  NEXT_PUBLIC_API_PROFILE?: string | undefined;
  NEXT_PUBLIC_DEMO_LATENCY_MS?: string | undefined;
}

/** Treat unset and blank values the same (`FOO=` in a .env file yields ""). */
const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalString = z.preprocess(blankToUndefined, z.string().trim().optional());

const dataModesSchema = optionalString
  .default('demo')
  .transform((value) => value.split(',').map((mode) => mode.trim().toLowerCase()))
  .pipe(
    z
      .array(
        z.enum(DATA_MODE_VALUES, {
          error: (issue) =>
            `unknown mode "${String(issue.input)}" (expected a comma list of: ${DATA_MODE_VALUES.join(', ')})`,
        }),
      )
      .nonempty('must list at least one mode'),
  )
  .transform((modes) => [...new Set(modes)] as [DataMode, ...DataMode[]]);

const latencySchema = optionalString.default('150-500').transform((value, ctx) => {
  const match = /^(\d+)\s*-\s*(\d+)$/.exec(value);
  if (!match) {
    ctx.addIssue({ code: 'custom', message: `expected "min-max" in milliseconds, got "${value}"` });
    return z.NEVER;
  }
  const min = Number(match[1]);
  const max = Number(match[2]);
  if (min > max) {
    ctx.addIssue({ code: 'custom', message: `min (${min}) must not be greater than max (${max})` });
    return z.NEVER;
  }
  return { min, max };
});

const envSchema = z
  .object({
    NEXT_PUBLIC_DATA_MODES: dataModesSchema,
    NEXT_PUBLIC_DEFAULT_MODE: z.preprocess(
      (value) => (typeof value === 'string' ? value.toLowerCase() : value),
      optionalString,
    ),
    NEXT_PUBLIC_API_BASE_URL: z.preprocess(
      blankToUndefined,
      z
        .url({ protocol: /^https?$/, error: 'must be an absolute http(s) URL' })
        .transform((url) => url.replace(/\/+$/, ''))
        .optional(),
    ),
    NEXT_PUBLIC_API_PROFILE: optionalString
      .default('standard')
      .pipe(
        z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]*$/, 'must be a lowercase identifier such as "standard"'),
      ),
    NEXT_PUBLIC_DEMO_LATENCY_MS: latencySchema,
  })
  .transform((raw, ctx): PublicEnv => {
    const dataModes = raw.NEXT_PUBLIC_DATA_MODES;
    const requested = raw.NEXT_PUBLIC_DEFAULT_MODE;
    let defaultMode: DataMode = dataModes[0];
    if (requested !== undefined) {
      const match = dataModes.find((mode) => mode === requested);
      if (!match) {
        ctx.addIssue({
          code: 'custom',
          path: ['NEXT_PUBLIC_DEFAULT_MODE'],
          message: `"${requested}" is not one of the enabled modes (${dataModes.join(', ')})`,
        });
        return z.NEVER;
      }
      defaultMode = match;
    }
    return {
      dataModes,
      defaultMode,
      apiBaseUrl: raw.NEXT_PUBLIC_API_BASE_URL,
      apiProfile: raw.NEXT_PUBLIC_API_PROFILE,
      demoLatencyMs: raw.NEXT_PUBLIC_DEMO_LATENCY_MS,
    };
  });

export class EnvValidationError extends Error {
  override readonly name = 'EnvValidationError';
}

/**
 * Parse and validate the public env. Throws `EnvValidationError` listing every problem.
 * Pure (takes its input explicitly) so it can be unit-tested.
 */
export function parsePublicEnv(raw: RawPublicEnv): PublicEnv {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    // One line per problem, keyed by the variable name (not the array index inside it).
    const problems = result.error.issues.map(
      (issue) => `  - ${String(issue.path[0] ?? 'env')}: ${issue.message}`,
    );
    throw new EnvValidationError(
      `Invalid public environment configuration (see apps/web/.env.example):\n${problems.join('\n')}`,
    );
  }
  return result.data;
}

/**
 * The validated env for the running app. Each variable is referenced explicitly
 * (never `process.env[key]` or a spread) so Next.js can inline it into client code.
 */
export const env: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_DATA_MODES: process.env.NEXT_PUBLIC_DATA_MODES,
  NEXT_PUBLIC_DEFAULT_MODE: process.env.NEXT_PUBLIC_DEFAULT_MODE,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_API_PROFILE: process.env.NEXT_PUBLIC_API_PROFILE,
  NEXT_PUBLIC_DEMO_LATENCY_MS: process.env.NEXT_PUBLIC_DEMO_LATENCY_MS,
});
