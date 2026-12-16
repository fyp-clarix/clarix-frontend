"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

export type AgentTab = "needs-you" | "history";

/**
 * The Agent page's open view, kept in the address (?tab=history) so a link, a reload and the back button all land
 * on it. "Needs you" is the default and leaves the address clean.
 */
export function useAgentTab(): [AgentTab, (tab: AgentTab) => void] {
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const tab: AgentTab =
    search.get("tab") === "history" ? "history" : "needs-you";

  const setTab = useCallback(
    (next: AgentTab) => {
      const params = new URLSearchParams(search);
      if (next === "history") params.set("tab", "history");
      else params.delete("tab");
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, search],
  );

  return [tab, setTab];
}
