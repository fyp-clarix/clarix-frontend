import { getCsrf, me } from "./modules/auth/api";
import type { Account } from "./modules/auth/types";
import { queryKeys } from "./query-keys";

// me() is null when logged out; getCsrf() restores the in-memory token after a reload.
async function loadSession(): Promise<Account | null> {
  const account = await me();
  if (account) await getCsrf();
  return account;
}

/**
 * The one set of options for the signed-in account's cache entry. Every reader passes the same queryFn: a reader
 * with skipToken would become the query's options, and invalidating "me" (after a new picture or logo, or a
 * membership change) would then refetch nothing.
 */
export const sessionQuery = {
  queryKey: queryKeys.auth.me(),
  queryFn: loadSession,
  retry: false,
  staleTime: Infinity, // the session changes only by log-in, log-out, a 401 or an explicit invalidation
} as const;

// Set by a deliberate log-out, so the page being left sends to /login without ?next=: the next account to sign in
// starts on its own home, not on the page the last one was reading. Cleared by the next log-in.
let signedOut = false;

export function markSignedOut(value: boolean) {
  signedOut = value;
}

/** Where a page that needs a session sends a signed-out visitor: back to this page after sign-in, unless they just logged out. */
export function loginPath(next: string): string {
  return signedOut ? "/login" : `/login?next=${encodeURIComponent(next)}`;
}
