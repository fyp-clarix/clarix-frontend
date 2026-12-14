import type { paths } from "../../schema";
import type { Json } from "../../types";

type List = paths["/api/v1/notifications"]["get"];
type UnreadCountOp = paths["/api/v1/notifications/unread-count"]["get"];

// OpenAPI leaves `type` and `params` untyped; their shapes are copied from the backend's registry
// (clarix-backend/src/features/notification/notification.types.ts). Keep the two in step.

type Role = "ORG_ADMIN" | "LEAD_COORDINATOR" | "COORDINATOR" | "STAFF";
/** A decimal string: a quantity (3 dp) or a token amount (18 dp). */
type Dec = string;
type Portion = {
  itemDescription: string;
  requestTitle: string;
  quantity: Dec;
  unit: string;
};
// The event a proposal is in (2026-12-14); older notifications lack it.
type InEvent = { eventId?: string };

export type NotificationParams = {
  ACCOUNT_REACTIVATED: Record<string, never>;
  ORGANIZATION_APPLIED: { organizationName: string };
  ORGANIZATION_APPROVED: { organizationName: string };
  ORGANIZATION_REJECTED: { organizationName: string };
  MEMBERSHIP_ADDED: { organizationName: string; role: Role };
  MEMBERSHIP_ROLE_CHANGED: { organizationName: string; role: Role };
  MEMBERSHIP_DEACTIVATED: { organizationName: string };
  VOLUNTEER_STATUS_CHANGED: {
    organizationName: string;
    volunteerEnabled: boolean;
  };
  MEMBERSHIP_CHANGED: {
    memberName: string;
    change: "ADDED" | "ROLE_CHANGED" | "DEACTIVATED" | "VOLUNTEER_CHANGED";
    role: Role | null;
    volunteerEnabled: boolean | null;
  };
  LOW_STOCK: {
    stockName: string;
    availableQuantity: Dec;
    lowStockThreshold: Dec;
    unit: string;
  };
  EVENT_INVITATION_SENT: { eventTitle: string; role: "LEAD" | "PARTICIPANT" };
  EVENT_PARTICIPANT_JOINED: { eventTitle: string; organizationName: string };
  EVENT_PARTICIPANT_DECLINED: { eventTitle: string; organizationName: string };
  EVENT_STOCK_CONTRIBUTED: {
    eventTitle: string;
    organizationName: string;
    stockName: string;
    quantity: Dec;
    unit: string;
  };
  LEAD_INVITATION_DECLINED: { eventTitle: string; organizationName: string };
  EVENT_ACTIVATED: { eventTitle: string; organizationName: string };
  ITEM_TARGET_MET: { requestTitle: string; itemDescription: string };
  REQUEST_TARGET_MET: { requestTitle: string };
  REQUEST_SUBMITTED: {
    requestTitle: string;
    eventTitle: string;
    itemCount: number;
  };
  REQUEST_ITEM_ADDED: { requestTitle: string; itemDescription: string };
  REQUEST_ITEM_CHANGED: { requestTitle: string; itemDescription: string };
  ASSIGNMENT_PROPOSED: Portion &
    InEvent & { eventTitle: string; stockName: string };
  ASSIGNMENT_WITHDRAWN: Portion & InEvent & { stockName: string };
  ASSIGNMENT_ACCEPTED: Portion & { organizationName: string };
  ASSIGNMENT_REJECTED: Portion & InEvent & { organizationName: string };
  VOLUNTEER_OFFERED: Portion & { organizationName: string };
  VOLUNTEER_ACCEPTED: { itemDescription: string; volunteerName: string };
  VOLUNTEER_DECLINED: { itemDescription: string; volunteerName: string };
  MISSION_COMPLETED: Portion & { organizationName: string; photoCount: number };
  MISSION_CANCELLED: Portion & { organizationName: string };
  ALLOCATION_REOPENED: Portion;
  DONATION_RECEIVED: {
    requestTitle: string;
    itemDescription: string;
    tokenAmount: Dec;
  };
  ORGANIZATION_WITHDRAWAL_STARTED: { tokenAmount: Dec; memberName: string };
  ORGANIZATION_WITHDRAWAL_PAID_OUT: { tokenAmount: Dec };
  ORGANIZATION_WITHDRAWAL_FAILED: { tokenAmount: Dec };
  SYSTEM_HEALTH_ALERT: {
    check:
      | "ANCHORING_STALLED"
      | "GAS_WALLET_LOW"
      | "AUDIT_SIGNER_LOW"
      | "TRANSAK_REFUSING";
    detail: string;
  };
  RECOMMENDATION_READY: {
    recommendationType:
      | "PRIORITY"
      | "RESOURCE_MATCH"
      | "VOLUNTEER_MATCH"
      | "MISSION_PROPOSAL"
      | "DUPLICATION_ALERT"
      | "SHORTAGE_ALERT"
      | "REVIEW_FLAG";
    eventTitle: string | null;
    itemDescription: string | null;
  };
  MISSION_STALLED: {
    itemDescription: string;
    requestTitle: string;
    stage: "NO_VOLUNTEER" | "OFFER_UNANSWERED" | "NOT_COMPLETED";
    hours: number;
  };
  DELIVERY_EVIDENCE_FLAGGED: {
    itemDescription: string;
    requestTitle: string;
    organizationName: string;
    reasons: EvidenceReason[];
  };
};

/** Why the delivery evidence review (evidence-v1, 2026-12-14) flagged a completed mission's proof. */
export type EvidenceReason =
  | "REUSED_PHOTO"
  | "TOO_FAST"
  | "SMALL_PHOTOS"
  | "REPEATED_PHOTO"
  | "PHOTO_MISMATCH"
  | "NOT_A_PHOTO"
  | "QUANTITY_MISMATCH"
  | "PHOTO_DOUBT";

export type NotificationType = keyof NotificationParams;

type RawPage = Json<List["responses"][200]>;
type RawNotification = RawPage["items"][number];

/** One notification, typed by `type`. A type the frontend doesn't know yet still arrives, with loose params. */
export type AppNotification = Omit<RawNotification, "type" | "params"> &
  (
    | {
        [K in NotificationType]: { type: K; params: NotificationParams[K] };
      }[NotificationType]
    | { type: string & {}; params: Record<string, unknown> }
  );

export type NotificationPage = Omit<RawPage, "items"> & {
  items: AppNotification[];
};
export type NotificationKind = RawNotification["kind"];
export type NotificationSubject = RawNotification["subject"];
export type UnreadCount = Json<UnreadCountOp["responses"][200]>;

/** What a `notification` live push carries; unreadCount is null on a replay after a reconnect. */
export type NotificationPush = {
  notification: AppNotification;
  unreadCount: number | null;
};

export type ListNotificationsParams = {
  unread?: boolean;
  page?: number;
  pageSize?: number;
};
