import type { Account } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./use-auth";

/** Where a signed-in account goes when no page was asked for: administrators to /admin, members to their workspace, everyone else to /. */
export function homeFor(account: Account) {
  if (account.platformRole === "SYSTEM_ADMIN") return "/admin";
  if (account.membership) return `/organizations/${account.membership.organizationId}/workspace`;
  return "/"; // the universal home page, until a separate one exists
}

const WORKSPACE = /^\/organizations\/([^/?#]+)\/workspace(?:[/?#]|$)/;

/**
 * Whether this account can use the page in ?next=. The page may have been left by a different account:
 * signing out on a workspace sends the next sign-in back to it, whoever that is. Convenience only; the
 * backend still decides access.
 */
export function canReach(path: string, account: Account) {
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/admin?")) return account.platformRole === "SYSTEM_ADMIN";
  const workspace = WORKSPACE.exec(path);
  if (workspace) return account.membership?.organizationId === workspace[1];
  return true;
}

/** Sends a signed-in visitor on to next (or their home) once the session has loaded; also runs right after sign-in. */
export function useSignedInRedirect(next?: string | null) {
  const { account, isLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isLoading && account) router.replace(next && canReach(next, account) ? next : homeFor(account));
  }, [account, isLoading, router, next]);
}
