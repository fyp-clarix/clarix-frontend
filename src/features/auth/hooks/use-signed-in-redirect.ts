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

/** Sends a signed-in visitor on to next (or their home) once the session has loaded; also runs right after sign-in. */
export function useSignedInRedirect(next?: string | null) {
  const { account, isLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isLoading && account) router.replace(next ?? homeFor(account));
  }, [account, isLoading, router, next]);
}
