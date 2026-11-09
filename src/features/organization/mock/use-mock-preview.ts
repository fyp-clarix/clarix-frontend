// TODO(backend): delete this file when wiring. Development-only switches for previewing the mock UI:
//   ?as=ORG_ADMIN|LEAD_COORDINATOR|COORDINATOR|STAFF|SYSTEM_ADMIN|outsider   stands in for the signed-in viewer
//   ?state=loading|empty|error                                               forces a list state
//   ?state=pending|rejected                                                  forces the /organizations/apply status
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { MOCK_ORG, MOCK_SELF_ID } from "./mock-data";
import type { MembershipRole } from "../types";

const ROLES: readonly MembershipRole[] = ["ORG_ADMIN", "LEAD_COORDINATOR", "COORDINATOR", "STAFF"];
const AS = [...ROLES, "SYSTEM_ADMIN", "outsider"] as const;
const STATES = ["loading", "empty", "error", "pending", "rejected"] as const;

type PreviewAs = (typeof AS)[number];
type PreviewState = (typeof STATES)[number];

export function useMockPreview() {
  const params = useSearchParams();
  if (process.env.NODE_ENV !== "development") return { as: null, state: null };
  const as = params.get("as");
  const state = params.get("state");
  return { as: AS.find((a) => a === as) ?? null, state: STATES.find((s) => s === state) ?? null } as { as: PreviewAs | null; state: PreviewState | null };
}

export type Viewer = {
  isLoading: boolean;
  signedIn: boolean;
  accountId: string | null;
  isSystemAdmin: boolean;
  membership: { organizationId: string; organizationName: string; role: MembershipRole } | null;
};

/** The signed-in account, or the ?as= stand-in. orgId makes a previewed member belong to the organization in the URL. */
export function useViewer(orgId?: string): Viewer {
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const { as } = useMockPreview();
  if (as) {
    const role = ROLES.find((r) => r === as);
    return {
      isLoading: false,
      signedIn: true,
      accountId: MOCK_SELF_ID,
      isSystemAdmin: as === "SYSTEM_ADMIN",
      membership: role ? { organizationId: orgId ?? MOCK_ORG.id, organizationName: MOCK_ORG.name, role } : null,
    };
  }
  return { isLoading, signedIn: Boolean(account), accountId: account?.id ?? null, isSystemAdmin: account?.platformRole === "SYSTEM_ADMIN", membership: account?.membership ?? null };
}

/** Local rows for a view, with the ?state= overrides applied. */
export function useMockRows<T>(seed: T[]) {
  const { state } = useMockPreview();
  const [rows, setRows] = useState(seed);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  function retry() {
    const next = new URLSearchParams(params);
    next.delete("state");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const unavailable = state === "loading" || state === "error";
  return { rows: unavailable ? undefined : state === "empty" ? [] : rows, setRows, isLoading: state === "loading", isError: state === "error", retry };
}
