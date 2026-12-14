import { sessionQuery, type MembershipRole } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

/** The signed-in account's role in this organization, from the auth provider's cache entry; undefined if not a member. */
export function useOrgRole(orgId: string): MembershipRole | undefined {
  const { data } = useQuery(sessionQuery);
  return data?.membership?.organizationId === orgId
    ? data.membership.role
    : undefined;
}
