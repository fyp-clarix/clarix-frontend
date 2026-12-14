import type {
  AppNotification,
  EvidenceReason,
  NotificationParams,
  NotificationType,
} from "@/lib/api";
import { formatQuantity } from "@/lib/quantity";
import { formatAmount, TOKEN_SYMBOL } from "@/lib/token-amount";

// What each notification says and where it leads. The backend sends a type and safe values only; the sentence is
// written here, short and plain, with no ids. Links follow the subject; workspace links need the reader's organization.

export type NotificationIcon =
  | "mission"
  | "stock"
  | "alert"
  | "money"
  | "done"
  | "people"
  | "request"
  | "event"
  | "org"
  | "system";

export type ReaderContext = { orgId: string | null; isAdmin: boolean };

const qty = (q: string, unit: string) => `${formatQuantity(q)} ${unit}`;
const usdc = (amount: string) => `${formatAmount(amount)} ${TOKEN_SYMBOL}`;
/** "a photo reused from another mission, completed within minutes", for an evidence flag. */
export const EVIDENCE_REASON: Record<EvidenceReason, string> = {
  REUSED_PHOTO: "a photo reused from another mission",
  TOO_FAST: "completed within minutes of being accepted",
  SMALL_PHOTOS: "only very small photos",
  REPEATED_PHOTO: "the same photo attached twice",
  PHOTO_MISMATCH: "an AI reading says the photos don't show the item",
  NOT_A_PHOTO: "an AI reading says it's a screenshot or stock image",
  QUANTITY_MISMATCH: "an AI reading says the quantity can't be right",
  PHOTO_DOUBT: "an AI reading wasn't sure the photos show the delivery",
};
const evidenceReasons = (reasons: EvidenceReason[]) =>
  reasons.map((r) => EVIDENCE_REASON[r]).join(", ");
const ROLE: Record<string, string> = {
  ORG_ADMIN: "admin",
  LEAD_COORDINATOR: "lead coordinator",
  COORDINATOR: "coordinator",
  STAFF: "staff",
};

type Copy<K extends NotificationType> = (p: NotificationParams[K]) => {
  title: string;
  icon: NotificationIcon;
};
const COPY: { [K in NotificationType]: Copy<K> } = {
  ACCOUNT_REACTIVATED: () => ({
    title: "Your account is active again.",
    icon: "people",
  }),
  ORGANIZATION_APPLIED: (p) => ({
    title: `${p.organizationName} applied to join Clarix.`,
    icon: "org",
  }),
  ORGANIZATION_APPROVED: (p) => ({
    title: `${p.organizationName} is approved.`,
    icon: "org",
  }),
  ORGANIZATION_REJECTED: (p) => ({
    title: `${p.organizationName}'s application was not approved.`,
    icon: "org",
  }),
  MEMBERSHIP_ADDED: (p) => ({
    title: `You joined ${p.organizationName} as ${ROLE[p.role] ?? p.role}.`,
    icon: "people",
  }),
  MEMBERSHIP_ROLE_CHANGED: (p) => ({
    title: `You're now ${ROLE[p.role] ?? p.role} at ${p.organizationName}.`,
    icon: "people",
  }),
  MEMBERSHIP_DEACTIVATED: (p) => ({
    title: `Your membership of ${p.organizationName} ended.`,
    icon: "people",
  }),
  VOLUNTEER_STATUS_CHANGED: (p) => ({
    title: p.volunteerEnabled
      ? `You can now volunteer for ${p.organizationName}.`
      : `You no longer volunteer for ${p.organizationName}.`,
    icon: "people",
  }),
  MEMBERSHIP_CHANGED: (p) => ({
    title:
      p.change === "ADDED"
        ? `${p.memberName} joined your organization.`
        : p.change === "ROLE_CHANGED"
          ? `${p.memberName} is now ${ROLE[p.role ?? ""] ?? "in a new role"}.`
          : p.change === "DEACTIVATED"
            ? `${p.memberName} left your organization.`
            : `${p.memberName} ${p.volunteerEnabled ? "can now volunteer" : "no longer volunteers"}.`,
    icon: "people",
  }),
  LOW_STOCK: (p) => ({
    title: `Low stock: ${p.stockName}, ${qty(p.availableQuantity, p.unit)} left (alert at ${formatQuantity(p.lowStockThreshold)}).`,
    icon: "alert",
  }),
  EVENT_INVITATION_SENT: (p) => ({
    title:
      p.role === "LEAD"
        ? `You're invited to lead ${p.eventTitle}.`
        : `You're invited to join ${p.eventTitle}.`,
    icon: "event",
  }),
  EVENT_PARTICIPANT_JOINED: (p) => ({
    title: `${p.organizationName} joined ${p.eventTitle}.`,
    icon: "event",
  }),
  EVENT_PARTICIPANT_DECLINED: (p) => ({
    title: `${p.organizationName} declined to join ${p.eventTitle}.`,
    icon: "event",
  }),
  EVENT_STOCK_CONTRIBUTED: (p) => ({
    title: `${p.organizationName} added ${qty(p.quantity, p.unit)} of ${p.stockName} to ${p.eventTitle}.`,
    icon: "stock",
  }),
  LEAD_INVITATION_DECLINED: (p) => ({
    title: `${p.organizationName} declined to lead ${p.eventTitle}.`,
    icon: "event",
  }),
  EVENT_ACTIVATED: (p) => ({
    title: `${p.eventTitle} is active, led by ${p.organizationName}.`,
    icon: "event",
  }),
  ITEM_TARGET_MET: (p) => ({
    title: `${p.itemDescription} is fully met on ${p.requestTitle}.`,
    icon: "done",
  }),
  REQUEST_TARGET_MET: (p) => ({
    title: `Everything on ${p.requestTitle} is met.`,
    icon: "done",
  }),
  REQUEST_SUBMITTED: (p) => ({
    title: `New request in ${p.eventTitle}: ${p.requestTitle} (${p.itemCount} ${p.itemCount === 1 ? "item" : "items"}).`,
    icon: "request",
  }),
  REQUEST_ITEM_ADDED: (p) => ({
    title: `${p.requestTitle} added ${p.itemDescription}.`,
    icon: "request",
  }),
  REQUEST_ITEM_CHANGED: (p) => ({
    title: `${p.requestTitle} changed ${p.itemDescription}.`,
    icon: "request",
  }),
  ASSIGNMENT_PROPOSED: (p) => ({
    title: `The lead asks for ${qty(p.quantity, p.unit)} of ${p.stockName} for ${p.requestTitle}.`,
    icon: "stock",
  }),
  ASSIGNMENT_WITHDRAWN: (p) => ({
    title: `The lead withdrew its ask for ${p.stockName} (${qty(p.quantity, p.unit)}).`,
    icon: "stock",
  }),
  ASSIGNMENT_ACCEPTED: (p) => ({
    title: `${p.organizationName} will provide ${qty(p.quantity, p.unit)} of ${p.itemDescription}.`,
    icon: "stock",
  }),
  ASSIGNMENT_REJECTED: (p) => ({
    title: `${p.organizationName} declined ${qty(p.quantity, p.unit)} of ${p.itemDescription}. Allocate again.`,
    icon: "stock",
  }),
  VOLUNTEER_OFFERED: (p) => ({
    title: `You're offered a mission: ${qty(p.quantity, p.unit)} of ${p.itemDescription} for ${p.requestTitle}.`,
    icon: "mission",
  }),
  VOLUNTEER_ACCEPTED: (p) => ({
    title: `${p.volunteerName} accepted the ${p.itemDescription} mission.`,
    icon: "people",
  }),
  VOLUNTEER_DECLINED: (p) => ({
    title: `${p.volunteerName} declined the ${p.itemDescription} mission. Offer someone else.`,
    icon: "people",
  }),
  MISSION_COMPLETED: (p) => ({
    title: `Mission completed: ${qty(p.quantity, p.unit)} of ${p.itemDescription}, ${p.photoCount} ${p.photoCount === 1 ? "photo" : "photos"}.`,
    icon: "done",
  }),
  MISSION_CANCELLED: (p) => ({
    title: `Mission cancelled: ${qty(p.quantity, p.unit)} of ${p.itemDescription} by ${p.organizationName}.`,
    icon: "mission",
  }),
  ALLOCATION_REOPENED: (p) => ({
    title: `${p.itemDescription} on ${p.requestTitle} needs allocating again (${qty(p.quantity, p.unit)}).`,
    icon: "request",
  }),
  DONATION_RECEIVED: (p) => ({
    title: `${usdc(p.tokenAmount)} donated to ${p.itemDescription} on ${p.requestTitle}.`,
    icon: "money",
  }),
  ORGANIZATION_WITHDRAWAL_STARTED: (p) => ({
    title: `${p.memberName} started a ${usdc(p.tokenAmount)} withdrawal.`,
    icon: "money",
  }),
  ORGANIZATION_WITHDRAWAL_PAID_OUT: (p) => ({
    title: `Withdrawal of ${usdc(p.tokenAmount)} paid out.`,
    icon: "money",
  }),
  ORGANIZATION_WITHDRAWAL_FAILED: (p) => ({
    title: `Withdrawal of ${usdc(p.tokenAmount)} failed.`,
    icon: "money",
  }),
  SYSTEM_HEALTH_ALERT: (p) => ({
    title:
      {
        ANCHORING_STALLED: "Blockchain recording is stuck.",
        GAS_WALLET_LOW: "The gas wallet is running low.",
        AUDIT_SIGNER_LOW: "The recording wallet is running low.",
        TRANSAK_REFUSING: "Payments are being refused.",
      }[p.check] + ` ${p.detail}`,
    icon: "system",
  }),
  RECOMMENDATION_READY: (p) => {
    const item = p.itemDescription ?? "an item";
    const where = p.eventTitle ? ` in ${p.eventTitle}` : "";
    const title =
      p.recommendationType === "SHORTAGE_ALERT"
        ? `Shortage: no stock covers ${item}${where}.`
        : p.recommendationType === "VOLUNTEER_MATCH"
          ? `Suggested volunteers for ${item}${where}.`
          : p.recommendationType === "REVIEW_FLAG"
            ? `A request${where} may need a look.`
            : `New suggestion for ${item}${where}.`;
    return {
      title,
      icon: p.recommendationType === "SHORTAGE_ALERT" ? "alert" : "stock",
    };
  },
  DELIVERY_EVIDENCE_FLAGGED: (p) => ({
    title: `The delivery proof for ${p.itemDescription} on ${p.requestTitle} may need a look: ${evidenceReasons(p.reasons)}. The mission is unchanged.`,
    icon: "alert",
  }),
  MISSION_STALLED: (p) => ({
    title:
      p.stage === "NO_VOLUNTEER"
        ? `${p.itemDescription} for ${p.requestTitle} has had no volunteer for ${p.hours} hours.`
        : p.stage === "OFFER_UNANSWERED"
          ? `You haven't answered the mission offer for ${p.itemDescription} (${p.hours} hours).`
          : `${p.itemDescription} for ${p.requestTitle} has been in progress for ${p.hours} hours.`,
    icon: "mission",
  }),
};

function hrefFor(
  n: AppNotification,
  { orgId, isAdmin }: ReaderContext,
): string {
  const ws = orgId ? `/organizations/${orgId}/workspace` : null;
  const { type, id } = n.subject;
  switch (type) {
    case "AidRequest":
      return `/requests/${id}`;
    case "Mission":
      return `/missions/${id}`;
    // A proposal opens its event's Allocation tab (2026-12-14): the owner decides there, the lead allocates again.
    // Any notice without an event (none after the 2026-12-14 backfill) opens the events list.
    case "EventAssignment": {
      if (!ws) return "/home";
      const eventId = (n.params as { eventId?: string }).eventId;
      if (!eventId) return `${ws}/events`;
      const focus = n.type === "ASSIGNMENT_PROPOSED" ? `&proposal=${id}` : "";
      return `${ws}/events/${eventId}?tab=allocation${focus}`;
    }
    case "EventParticipation":
      return ws ? `${ws}/events` : "/home";
    case "Event":
      return isAdmin
        ? `/admin/events/${id}`
        : ws
          ? `${ws}/events/${id}`
          : `/events/${id}`;
    case "Organization":
      if (isAdmin) return "/admin/organizations";
      if (n.type.startsWith("ORGANIZATION_WITHDRAWAL"))
        return `/organizations/${id}/workspace/wallet`;
      if (
        n.type.startsWith("MEMBERSHIP") ||
        n.type === "VOLUNTEER_STATUS_CHANGED"
      )
        return `/organizations/${id}/workspace/members`;
      // The applicant has no workspace; their application page shows the decision and lets them apply again.
      return n.type === "ORGANIZATION_REJECTED"
        ? "/organizations/apply"
        : `/organizations/${id}/workspace`;
    case "OrganizationInventory":
      return ws ? `${ws}/inventory` : "/home";
    case "SystemHealth":
      return "/admin";
    // A suggestion is reviewed by an organization (its Suggestions page) or, with none, by the system admin.
    case "AgentRecommendation":
      return isAdmin
        ? "/admin/appeals"
        : ws
          ? `${ws}/suggestions?focus=${id}`
          : "/home";
    default:
      return "/home";
  }
}

export type Described = { title: string; icon: NotificationIcon; href: string };

export function describe(n: AppNotification, reader: ReaderContext): Described {
  const copy = (COPY as Record<string, Copy<NotificationType> | undefined>)[
    n.type
  ];
  try {
    if (copy) return { ...copy(n.params as never), href: hrefFor(n, reader) };
  } catch {
    // Params that don't match (an older backend) fall through to the plain line.
  }
  return {
    title: "You have an update.",
    icon: "system",
    href: hrefFor(n, reader),
  };
}

// timeAgo moved to @/lib/format (the copilot and agent features use it too); re-exported for this feature.
export { timeAgo } from "@/lib/format";

/** "Today", "Yesterday" or the date, for grouping the full list. */
export function dayLabel(iso: string, now: number): string {
  const d = new Date(iso);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const diff = Math.floor(
    (today.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}
