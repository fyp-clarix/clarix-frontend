import type {
  Account,
  EventDetail,
  MembershipRole,
  ParticipationRole,
} from "@/lib/api";
import { roleAllows } from "@/lib/roles";

// Convenience only: these hide controls, and the backend enforces every rule.

/** Accepting the lead invitation needs a LEAD_COORDINATOR; a participant invitation also allows the ORG_ADMIN. */
export const canAcceptInvitation = (
  memberRole: MembershipRole,
  invitationRole: ParticipationRole,
) => roleAllows(memberRole, ["LEAD_COORDINATOR"]);

export const canDeclineInvitation = (memberRole: MembershipRole) =>
  memberRole === "ORG_ADMIN" || memberRole === "LEAD_COORDINATOR";

/** The viewing organization leads this event: its members see the allocation area. */
export const leadsEvent = (event: EventDetail, orgId: string) =>
  event.lead?.organizationId === orgId;

/** The lead organization's ORG_ADMIN, LEAD_COORDINATORs and COORDINATORs allocate and withdraw, while the event is active (2026-12-14). */
export const canAllocate = (event: EventDetail, account: Account | null) =>
  event.event.status === "ACTIVE" &&
  roleAllows(account?.membership?.role, ["LEAD_COORDINATOR", "COORDINATOR"]) &&
  account?.membership?.organizationId === event.lead?.organizationId;

/**
 * A participating organization's ORG_ADMIN, LEAD_COORDINATORs and COORDINATORs commit their own stock to requests,
 * while the event is active (2026-12-14). Only the lead proposes another organization's stock.
 */
export const canCommitOwn = (
  event: EventDetail,
  account: Account | null,
  orgId: string,
) =>
  event.event.status === "ACTIVE" &&
  account?.membership?.organizationId === orgId &&
  roleAllows(account?.membership?.role, ["LEAD_COORDINATOR", "COORDINATOR"]) &&
  event.participations.some(
    (p) => p.organization.id === orgId && p.status === "ACTIVE",
  );

/** The lead organization acts through its role holders: any of its ORG_ADMINs or LEAD_COORDINATORs invites, while the event is active. */
export const canInviteParticipants = (
  event: EventDetail,
  account: Account | null,
) =>
  event.event.status === "ACTIVE" &&
  roleAllows(account?.membership?.role, ["LEAD_COORDINATOR"]) &&
  account?.membership?.organizationId === event.lead?.organizationId;

/** The lead organization's ORG_ADMIN and LEAD_COORDINATOR read its event report (S8 R1). */
export const canSeeEventReport = (
  event: EventDetail,
  account: Account | null,
) =>
  event.event.status !== "AWAITING_LEAD" &&
  account?.membership?.organizationId === event.lead?.organizationId &&
  (account?.membership?.role === "ORG_ADMIN" ||
    account?.membership?.role === "LEAD_COORDINATOR");
