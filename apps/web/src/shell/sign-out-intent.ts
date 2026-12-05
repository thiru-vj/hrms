/**
 * Tells the AuthGuard that the next "signed out" it sees was asked for by the user (Log out,
 * Switch mode), so it sends them to a plain `/login` instead of `/login?next=<this page>`.
 * An expired session keeps `next`, so the user lands back where they were.
 */
let intentional = false;

export function markIntentionalSignOut(): void {
  intentional = true;
}

/** Read and reset the flag. */
export function consumeIntentionalSignOut(): boolean {
  const value = intentional;
  intentional = false;
  return value;
}
