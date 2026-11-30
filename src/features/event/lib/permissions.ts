import type { Account, EventDetail, MembershipRole, ParticipationRole } from "@/lib/api";

// Convenience only: these hide controls, and the backend enforces every rule.

/** Accepting the lead invitation needs a LEAD_COORDINATOR; a participant invitation also allows the ORG_ADMIN. */
export const canAcceptInvitation = (memberRole: MembershipRole, invitationRole: ParticipationRole) =>
  invitationRole === "LEAD" ? memberRole === "LEAD_COORDINATOR" : memberRole === "ORG_ADMIN" || memberRole === "LEAD_COORDINATOR";

export const canDeclineInvitation = (memberRole: MembershipRole) => memberRole === "ORG_ADMIN" || memberRole === "LEAD_COORDINATOR";

/** The viewing organization leads this event: its members see the allocation area. */
export const leadsEvent = (event: EventDetail, orgId: string) => event.lead?.organizationId === orgId;

/** Any LEAD_COORDINATOR of the lead organization allocates stock and withdraws proposals, while the event is active. */
export const canAllocate = (event: EventDetail, account: Account | null) => canInviteParticipants(event, account);

/** The lead organization acts through its role holders: any of its LEAD_COORDINATORs invites, while the event is active. */
export const canInviteParticipants = (event: EventDetail, account: Account | null) =>
  event.event.status === "ACTIVE" &&
  account?.membership?.role === "LEAD_COORDINATOR" &&
  account.membership.organizationId === event.lead?.organizationId;

/** The lead organization's ORG_ADMIN and LEAD_COORDINATOR read its event report (S8 R1). */
export const canSeeEventReport = (event: EventDetail, account: Account | null) =>
  event.event.status !== "AWAITING_LEAD" &&
  account?.membership?.organizationId === event.lead?.organizationId &&
  (account?.membership?.role === "ORG_ADMIN" || account?.membership?.role === "LEAD_COORDINATOR");
