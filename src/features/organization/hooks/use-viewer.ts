import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import type { Account } from "@/lib/api";

export type Viewer = {
  isLoading: boolean;
  signedIn: boolean;
  accountId: string | null;
  isSystemAdmin: boolean;
  membership: Account["membership"];
};

/** The signed-in account as the organization pages need it. Loading until hydrated, so the server render matches. */
export function useViewer(): Viewer {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;

  return {
    isLoading,
    signedIn: Boolean(account),
    accountId: account?.id ?? null,
    isSystemAdmin: account?.platformRole === "SYSTEM_ADMIN",
    membership: account?.membership ?? null,
  };
}
