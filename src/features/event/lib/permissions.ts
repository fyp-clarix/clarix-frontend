import type { EventDetail, MembershipRole, ParticipationRole } from "@/lib/api";

// Convenience only: these hide controls, and the backend enforces every rule.

/** Accepting the lead invitation needs a LEAD_COORDINATOR; a participant invitation also allows the ORG_ADMIN. */
export const canAcceptInvitation = (memberRole: MembershipRole, invitationRole: ParticipationRole) =>
  invitationRole === "LEAD" ? memberRole === "LEAD_COORDINATOR" : memberRole === "ORG_ADMIN" || memberRole === "LEAD_COORDINATOR";

export const canDeclineInvitation = (memberRole: MembershipRole) => memberRole === "ORG_ADMIN" || memberRole === "LEAD_COORDINATOR";

/** Only the account that accepted leadership can invite organizations, and only while the event is active. */
export const canInviteParticipants = (event: EventDetail, accountId: string | null) =>
  event.event.status === "ACTIVE" && accountId !== null && event.lead?.accountId === accountId;
