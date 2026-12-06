/** Thrown by {@link invariant}. Programming errors only, never user-facing validation. */
export class InvariantError extends Error {
  override readonly name = 'InvariantError';
}

/**
 * Assert a condition that must hold if the code is correct.
 * Narrows `condition` for the rest of the scope.
 */
export function invariant(condition: unknown, message: string | (() => string)): asserts condition {
  if (!condition) {
    throw new InvariantError(typeof message === 'function' ? message() : message);
  }
}

/** Exhaustiveness guard for `switch` statements over unions. */
export function assertNever(value: never, message?: string): never {
  throw new InvariantError(message ?? `Unexpected value: ${JSON.stringify(value)}`);
}
