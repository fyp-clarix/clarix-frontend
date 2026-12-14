"use client";

import {
  type Account,
  authApi,
  markSignedOut,
  queryKeys,
  sessionQuery,
} from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, ReactNode } from "react";

type AuthContextValue = {
  account: Account | null;
  isLoading: boolean;
  logIn: (account: Account) => void;
  logOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery(sessionQuery);

  // Call after authApi.login(), which has already stored the CSRF token.
  function logIn(account: Account) {
    markSignedOut(false);
    queryClient.setQueryData(queryKeys.auth.me(), account);
  }

  async function logOut() {
    await authApi.logout(); // also clears the CSRF token
    markSignedOut(true); // the page being left sends to plain /login, not back to itself
    // Update "me" in place: clear() would remove it and detach this provider's observer,
    // so a later setQueryData would land in a new query that nothing renders.
    queryClient.setQueryData(queryKeys.auth.me(), null);
    // Drop every other cached query and mutation from the old session
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== queryKeys.auth.all[0],
    });
    queryClient.getMutationCache().clear();
  }

  return (
    <AuthContext.Provider
      value={{ account: data ?? null, isLoading: isPending, logIn, logOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}
