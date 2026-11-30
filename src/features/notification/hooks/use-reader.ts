import { queryKeys, type Account } from "@/lib/api";
import { skipToken, useQuery } from "@tanstack/react-query";
import type { ReaderContext } from "../lib/copy";

/** The signed-in account's organization and role, read from the auth provider's cache entry, for notification links. */
export function useReader(): ReaderContext & { signedIn: boolean } {
  const { data } = useQuery<Account | null>({ queryKey: queryKeys.auth.me(), queryFn: skipToken });
  return { signedIn: !!data, orgId: data?.membership?.organizationId ?? null, isAdmin: data?.platformRole === "SYSTEM_ADMIN" };
}
