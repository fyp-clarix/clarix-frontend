import type { AccountStatus } from "@/lib/api";
import {
  usePathname,
  useRouter,
  useSearchParams,
  type ReadonlyURLSearchParams,
} from "next/navigation";
import { useCallback } from "react";

const STATUSES: readonly AccountStatus[] = ["ACTIVE", "SUSPENDED", "CLOSED"];

export type AccountFilters = {
  q: string;
  status?: AccountStatus;
  page: number;
};

function parse(params: ReadonlyURLSearchParams): AccountFilters {
  const status = params.get("status");
  return {
    q: params.get("q") ?? "",
    status: STATUSES.find((s) => s === status),
    page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
  };
}

/** Search, status and page live in the URL (?q=&status=&page=), so back/forward and reloads keep the view. */
export function useAccountFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const update = useCallback(
    (next: Partial<AccountFilters>) => {
      const merged = { ...parse(params), ...next };
      // A new search or status starts again at page 1
      if (("q" in next || "status" in next) && !("page" in next))
        merged.page = 1;
      const qs = new URLSearchParams();
      if (merged.q.trim()) qs.set("q", merged.q.trim());
      if (merged.status) qs.set("status", merged.status);
      if (merged.page > 1) qs.set("page", String(merged.page));
      const query = qs.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [params, pathname, router],
  );

  return { filters: parse(params), update };
}
