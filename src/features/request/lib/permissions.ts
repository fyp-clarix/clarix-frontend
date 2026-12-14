import type { Account, AidRequest, MembershipRole } from "@/lib/api";

// Convenience only: these hide controls, and the backend enforces every rule.

/** The organization roles that create and edit their organization's requests (the same roles that edit inventory). */
export const REQUESTER_ROLES: readonly MembershipRole[] = [
  "ORG_ADMIN",
  "LEAD_COORDINATOR",
  "COORDINATOR",
];

/** Everyone signed in may request help as a member, except the system admin. */
export const canRequestAsMember = (account: Account | null) =>
  account !== null && account.platformRole !== "SYSTEM_ADMIN";

/** Requesting for an organization needs a requester role in an organization taking part in the event. */
export function organizationToRequestFor(
  account: Account | null,
  participantIds: string[],
) {
  const membership = account?.membership;
  if (
    !membership ||
    !REQUESTER_ROLES.includes(membership.role) ||
    !participantIds.includes(membership.organizationId)
  )
    return null;
  return { id: membership.organizationId, name: membership.organizationName };
}

/** The requester: the member who submitted a member request, or a requester role of the requesting organization. */
export function isRequester(request: AidRequest, account: Account | null) {
  if (!account) return false;
  if (request.requester.type === "MEMBER")
    return request.submittedBy.id === account.id;
  const membership = account.membership;
  return (
    membership !== null &&
    membership.organizationId === request.requester.organization?.id &&
    REQUESTER_ROLES.includes(membership.role)
  );
}

/** Why a request can't change any more, or null while it still can. */
export function lockedReason(request: AidRequest): string | null {
  // An appeal has no event; only its own status locks it.
  if (request.event && request.event.status !== "ACTIVE")
    return "The event is no longer active, so this request can't change.";
  if (request.status !== "OPEN")
    return "This request has met its target, so it can't change.";
  return null;
}
